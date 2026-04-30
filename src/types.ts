/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type Unit = 'mg' | 'UI' | 'mcg' | 'g' | 'mEq';

export interface Medication {
  id: string;
  name: string;
  unit: Unit;
  doseOptions: number[]; // mg/kg, mcg/kg or UI/kg (dose_opcoes)
  suggestedDose: number; 
  interval: string; // (intervalo)
  maxDoseAbsolute?: number; // numeric for calculation (F)
  presentation: string; // text description (G)
  presentationValue: number; // total units in one presentation
  reconstitutionSubstance?: string; 
  reconstitutionVolume?: number; // mL (H)
  concentration: number; // units per mL (I)
  dilutionBase: string; // (J)
  dilutionVolume: number; 
  infusionTime: string; // (K)
  alerts: string[]; // (alertas/L)
  isPremium?: boolean;
  isContinuous?: boolean; // If dose is per minute (e.g. mcg/kg/min)
}

export interface CalculationResult {
  medication: Medication;
  weight: number;
  totalDose: number; // For continuous, this is dose per minute
  selectedDosePerKg: number;
  reconstitutionVolume?: number;
  volumeInMl?: number; // Volume to be drawn after reconstitution
  dilutionVolume: number;
  presentationCount: number;
  activeAlerts: string[];
  infusionRate?: number; // mL/h (for continuous)
}

export interface EmergencyProtocol {
  name: string;
  steps: string[];
  mainMedication: {
    name: string;
    dose: string;
    interval?: string;
    adultMax?: string;
    max?: string;
    minimo?: string;
  };
  secondLine?: {
    name: string;
    dose: string;
  };
  support?: string[];
  flow?: string[];
  alerts: string[];
}
