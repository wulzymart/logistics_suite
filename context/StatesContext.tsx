"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { getStatesAndCities } from "./actions";

type LocationsContextType = {
  getStates: () => Omit<RegionState, "cities">[];
  getStateById: (stateId: number) => RegionState | undefined;
  getCityById: (cityId: number) => City | undefined;
  isLoading: boolean;
  error: string | null;
  getCities: (stateId: number) => City[];
};

interface City {
  id: number;
  name: string;
}

interface RegionState {
  id: number;
  name: string;
  cities: City[];
}

const LocationsContext = createContext<LocationsContextType | undefined>(
  undefined
);

export const LocationsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [states, setStates] = useState<RegionState[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const cities: City[] = states.reduce((acc: City[], state) => {
    return [...acc, ...state.cities];
  }, []);

  useEffect(() => {
    let cancelled = false;
    getStatesAndCities().then((response) => {
      if (cancelled) return;
      if (response.success) {
        setStates(response.states!);
        setIsLoading(false);
      } else {
        setError(response.error || "Failed to fetch states and cities");
        setIsLoading(false);
      }
    }).catch((err) => {
      if (cancelled) return;
      setError(err instanceof Error ? err.message : "Failed to fetch states and cities");
      setIsLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const getStates = (): Omit<RegionState, "cities">[] => {
    return states.map(({ cities, ...state }) => state);
  };
  const getCities = (stateId: number): City[] => {
    return states.find((state) => state.id === stateId)?.cities || [];
  };
  const getStateById = (stateId: number): RegionState | undefined => {
    return states.find((state) => state.id === stateId);
  };
  const getCityById = (cityId: number): City | undefined => {
    return cities.find((city) => city.id === cityId);
  };

  return (
    <LocationsContext.Provider
      value={{
        getStates,
        getCities,
        getStateById,
        getCityById,
        isLoading,
        error,
      }}
    >
      {children}
    </LocationsContext.Provider>
  );
};

export const useLocations = () => {
  const context = useContext(LocationsContext);
  if (context === undefined) {
    throw new Error("useLocations must be used within a LocationsProvider");
  }
  return context;
};
