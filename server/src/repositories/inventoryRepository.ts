import { ClientSession, Types } from "mongoose";
import { IInventoryItem, InventoryItem } from "../models/InventoryItem";

export interface StockRequirement {
  ingredientId: string;
  quantityNeeded: number;
}

export class InventoryRepository {
  public async findByIds(ids: string[]): Promise<IInventoryItem[]> {
    const uniqueValidIds = Array.from(
      new Set(ids.filter((id) => Types.ObjectId.isValid(id)))
    ).map((id) => new Types.ObjectId(id));

    if (uniqueValidIds.length === 0) {
      return [];
    }

    return InventoryItem.find({ _id: { $in: uniqueValidIds } }).exec();
  }

  public async decrementStockAtomic(
    requirements: StockRequirement[],
    session?: ClientSession
  ): Promise<IInventoryItem[]> {
    const aggregated = new Map<string, number>();

    for (const req of requirements) {
      if (
        !Types.ObjectId.isValid(req.ingredientId) ||
        !Number.isFinite(req.quantityNeeded) ||
        req.quantityNeeded <= 0
      ) {
        throw new Error(
          `Invalid stock requirement for ingredient ${req.ingredientId}.`
        );
      }
      const prev = aggregated.get(req.ingredientId) ?? 0;
      aggregated.set(req.ingredientId, prev + req.quantityNeeded);
    }

    const sortedEntries = Array.from(aggregated.entries()).sort(([a], [b]) =>
      a.localeCompare(b)
    );
    const decremented: StockRequirement[] = [];
    const updatedItems: IInventoryItem[] = [];

    for (const [ingredientId, quantityNeeded] of sortedEntries) {
      const updated = await InventoryItem.findOneAndUpdate(
        {
          _id: new Types.ObjectId(ingredientId),
          quantity: { $gte: quantityNeeded },
        },
        {
          $inc: { quantity: -quantityNeeded },
        },
        {
          new: true,
          runValidators: true,
          session,
        }
      ).exec();

      if (!updated) {
        if (!session) {
          for (const prevItem of decremented) {
            try {
              await InventoryItem.updateOne(
                { _id: new Types.ObjectId(prevItem.ingredientId) },
                { $inc: { quantity: prevItem.quantityNeeded } }
              ).exec();
            } catch (rollbackError) {
              console.error(
                `Failed to roll back stock for ${prevItem.ingredientId}:`,
                rollbackError
              );
            }
          }
        }
        throw new Error(
          `Insufficient stock for ingredient ${ingredientId} (requested ${quantityNeeded}).`
        );
      }

      decremented.push({ ingredientId, quantityNeeded });
      updatedItems.push(updated);
    }

    return updatedItems;
  }
}