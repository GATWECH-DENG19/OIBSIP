import { useEffect, useState } from "react";

export interface UserLocation {
  latitude: number;
  longitude: number;
}

export type UserLocationStatus =
  | "locating"
  | "located"
  | "unsupported"
  | "denied"
  | "unavailable";

function locationErrorStatus(error: GeolocationPositionError): UserLocationStatus {
  return error.code === error.PERMISSION_DENIED ? "denied" : "unavailable";
}

export function useUserLocation(): {
  location: UserLocation | null;
  status: UserLocationStatus;
} {
  const [location, setLocation] = useState<UserLocation | null>(null);
  const [status, setStatus] = useState<UserLocationStatus>("locating");

  useEffect(() => {
    if (!navigator.geolocation) {
      setStatus("unsupported");
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        setLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setStatus("located");
      },
      (error) => setStatus(locationErrorStatus(error)),
      {
        enableHighAccuracy: true,
        maximumAge: 15_000,
        timeout: 15_000,
      }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  return { location, status };
}
