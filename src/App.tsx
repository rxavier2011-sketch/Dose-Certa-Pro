/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Activity, 
  ChevronLeft, 
  ChevronRight, 
  Search, 
  Weight, 
  Clock, 
  Droplets, 
  AlertTriangle, 
  Package, 
  Info,
  CreditCard,
  CheckCircle2,
  Lock,
  Shield,
  Zap
} from 'lucide-react';
import { MEDICATIONS } from './data/medications';
import { Medication, CalculationResult } from './types';

const EMERGENCY_SITUATIONS = [
  { 
    id: 'pcr', 
    name: 'Parada Cardíaca', 
    icon: '🚨', 
    ids: ['adrenalina', 'amiodarona', 'atropina', 'bicarbonato-sodio', 'gluconato-calcio'],
    protocol: {
      name: "Parada Cardíaca",
      steps: ["Iniciar RCP imediatamente", "Oxigênio + monitor", "Obter acesso EV/IO"],
      mainMedication: {
        name: "Adrenalina",
        dose: "0,01 mg/kg",
        interval: "a cada 3-5 min",
        adultMax: "1 mg"
      },
      flow: ["Ritmo chocável → desfibrilar", "Ritmo não chocável → continuar RCP + adrenalina"],
      alerts: ["Não atrasar compressões", "Reavaliar ritmo a cada 2 min"]
    }
  },
  { 
    id: 'convulsao', 
    name: 'Convulsão', 
    icon: '🧠', 
    ids: ['diazepam', 'fenitoina', 'midazolam'],
    protocol: {
      name: "Convulsão",
      steps: ["Proteger vias aéreas", "Oxigênio", "Acesso EV"],
      mainMedication: {
        name: "Diazepam",
        dose: "0,15-0,2 mg/kg",
        max: "10 mg"
      },
      secondLine: {
        name: "Fenitoína",
        dose: "15-20 mg/kg"
      },
      alerts: ["Monitorar respiração", "Repetir benzodiazepínico se necessário"]
    }
  },
  { 
    id: 'choque', 
    name: 'Choque', 
    icon: '⚡', 
    ids: ['adrenalina', 'noradrenalina', 'dobutamina', 'dopamina', 'fentanil'],
    protocol: {
      name: "Choque",
      steps: ["Acesso venoso rápido", "Expansão volêmica", "Monitorização"],
      mainMedication: {
        name: "Noradrenalina",
        dose: "0,05-0,5 mcg/kg/min"
      },
      support: ["Hidrocortisona", "Antibiótico precoce"],
      alerts: ["Monitorar pressão", "Ajuste contínuo de dose"]
    }
  },
  { 
    id: 'bradicardia', 
    name: 'Bradicardia', 
    icon: '💓', 
    ids: ['atropina', 'adrenalina'],
    protocol: {
      name: "Bradicardia",
      steps: ["Avaliar instabilidade", "Oxigênio", "Monitor"],
      mainMedication: {
        name: "Atropina",
        dose: "0,02 mg/kg",
        minimo: "0,1 mg",
        max: "0,5 mg pediátrico"
      },
      alerts: ["Se refratário → considerar adrenalina"]
    }
  },
  { 
    id: 'taquicardia', 
    name: 'Taquicardia', 
    icon: '🫀', 
    ids: ['amiodarona'],
    protocol: {
      name: "Taquicardia",
      steps: ["Avaliar estabilidade", "Monitor cardíaco"],
      mainMedication: {
        name: "Amiodarona",
        dose: "5 mg/kg"
      },
      alerts: ["Se instável → cardioversão"]
    }
  },
  { 
    id: 'anafilaxia', 
    name: 'Anafilaxia', 
    icon: '🐝', 
    ids: ['adrenalina', 'hidrocortisona'],
    protocol: {
      name: "Anafilaxia",
      steps: ["Oxigênio", "Acesso EV", "Monitorização"],
      mainMedication: {
        name: "Adrenalina IM",
        dose: "0,01 mg/kg",
        max: "0,5 mg"
      },
      support: ["Anti-histamínico", "Corticóide"],
      alerts: ["Aplicar imediatamente", "Repetir se necessário"]
    }
  },
];

const EMERGENCY_MED_IDS = Array.from(new Set(EMERGENCY_SITUATIONS.flatMap(s => s.ids)));

// Utils
const calculateDose = (med: Medication, weight: number, selectedDosePerKg?: number): CalculationResult => {
  const dosePerKg = selectedDosePerKg || med.suggestedDose;
  let totalDose = dosePerKg * weight;
  const activeAlerts: string[] = [...med.alerts];

  if (med.maxDoseAbsolute && totalDose > med.maxDoseAbsolute) {
    totalDose = med.maxDoseAbsolute;
    activeAlerts.push(`Dose máxima absoluta de ${med.maxDoseAbsolute}${med.unit} atingida.`);
  }

  const count = Math.ceil(totalDose / (med.presentationValue || 1));
  const volumeInMl = totalDose / med.concentration;

  let infusionRate: number | undefined;
  if (med.isContinuous) {
    // Logic for rate calculation (mL/h)
    // Rate = Dose (mcg/kg/min) * Weight * 60 / Final Concentration (mcg/mL)
    // In our case, we assume one presentation is added to the dilution volume
    // Final Concentration = Presentation Value / Dilution Volume
    const finalConc = med.presentationValue / med.dilutionVolume;
    infusionRate = (dosePerKg * weight * 60) / finalConc;
  }

  return {
    medication: med,
    weight,
    totalDose,
    selectedDosePerKg: dosePerKg,
    reconstitutionVolume: med.reconstitutionVolume,
    volumeInMl,
    dilutionVolume: med.dilutionVolume,
    presentationCount: count,
    activeAlerts,
    infusionRate
  };
};

export default function App() {
  const [screen, setScreen] = useState<'HOME' | 'MED_LIST' | 'RESULT' | 'PREMIUM' | 'INFO'>('HOME');
  const [weight, setWeight] = useState<string>('70');
  const [age, setAge] = useState<string>('35');
  const [search, setSearch] = useState('');
  const [selectedMed, setSelectedMed] = useState<Medication | null>(null);
  const [customDose, setCustomDose] = useState<number | null>(null);
  const [isPremium, setIsPremium] = useState(false);
  const [isEmergency, setIsEmergency] = useState(false);
  const [selectedSituationId, setSelectedSituationId] = useState<string | null>(null);

  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const shareResult = () => {
    if (!result) return;
    const text = `*DoseCerta Pro - Resumo*\n\n💉 *${result.medication.name}*\n⚖️ Peso: ${result.weight}kg\n🧪 Dose: ${result.totalDose.toLocaleString('pt-BR')} ${result.medication.unit}\n💉 Volume: ${result.volumeInMl.toFixed(2).replace('.', ',')} mL\n💧 Diluição: ${result.medication.dilutionBase}\n⏱ Tempo: ${result.medication.infusionTime}\n\n_Calculado via DoseCerta Pro_`;
    
    if (navigator.share) {
      navigator.share({ title: 'Resultado Calculadora', text }).catch(() => {
        navigator.clipboard.writeText(text);
        showToast('Copiado para a área de transferência');
      });
    } else {
      navigator.clipboard.writeText(text);
      showToast('Copiado para a área de transferência');
    }
  };

  const filteredMeds = useMemo(() => {
    let meds = MEDICATIONS;
    if (isEmergency) {
      const allowedIds = selectedSituationId 
        ? EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.ids || []
        : EMERGENCY_MED_IDS;
      meds = MEDICATIONS.filter(m => allowedIds.includes(m.id));
    }
    return meds.filter(m => 
      m.name.toLowerCase().includes(search.toLowerCase())
    );
  }, [search, isEmergency, selectedSituationId]);

  const result = useMemo(() => {
    if (!selectedMed || !weight) return null;
    return calculateDose(selectedMed, parseFloat(weight), customDose || undefined);
  }, [selectedMed, weight, customDose]);

  const toggleEmergency = () => {
    const newEmergency = !isEmergency;
    setIsEmergency(newEmergency);
    setSearch('');
    setSelectedSituationId(null);
    if (!newEmergency) {
      setScreen('HOME');
    } else {
      setScreen('HOME');
    }
  };

  const handleSituationSelect = (id: string) => {
    setSelectedSituationId(id);
    setScreen('MED_LIST');
  };

  const handleMedSelect = (med: Medication) => {
    if (med.isPremium && !isPremium) {
      setScreen('PREMIUM');
      return;
    }
    setSelectedMed(med);
    setCustomDose(med.suggestedDose);
    setScreen('RESULT');
  };

  const goBack = () => {
    if (screen === 'RESULT') {
      setScreen('MED_LIST');
      setCustomDose(null);
    }
    else if (screen === 'MED_LIST') {
      if (selectedSituationId) {
        setSelectedSituationId(null);
        setScreen('HOME');
      } else {
        setScreen('HOME');
      }
    }
    else if (screen === 'PREMIUM') setScreen('MED_LIST');
    else if (screen === 'INFO') setScreen('HOME');
  };

  return (
    <div className={`min-h-screen ${isEmergency ? 'bg-red-50' : 'bg-slate-50'} text-slate-900 font-sans flex flex-col items-center justify-start overflow-hidden transition-colors duration-500`}>
      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div 
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 100 }}
            className="fixed bottom-10 z-[100] bg-slate-900 text-white px-6 py-3 rounded-2xl shadow-2xl font-bold flex items-center gap-3 border border-slate-700"
          >
            <CheckCircle2 className="w-5 h-5 text-emerald-400" />
            {toast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <header className={`w-full max-w-md ${isEmergency ? 'bg-red-600 border-red-700' : 'bg-white border-slate-200'} border-b px-6 py-4 flex items-center justify-between sticky top-0 z-50 transition-colors duration-500`}>
        <div className="flex items-center gap-2">
          {screen !== 'HOME' && (
            <button onClick={goBack} className={`p-2 -ml-2 rounded-full transition-colors ${isEmergency ? 'hover:bg-red-700 text-white' : 'hover:bg-slate-100 text-blue-600'}`}>
              <ChevronLeft className="w-6 h-6" />
            </button>
          )}
          <h1 className={`text-xl font-bold tracking-tight transition-colors ${isEmergency ? 'text-white' : 'text-blue-800'}`}>
            {isEmergency ? 'EMERGÊNCIA' : 'DoseCerta Pro'}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={toggleEmergency}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full font-black text-[10px] tracking-tighter transition-all shadow-lg active:scale-90 ${
              isEmergency 
                ? 'bg-white text-red-600 animate-pulse ring-4 ring-red-400/30' 
                : 'bg-red-600 text-white hover:bg-red-700'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" /> 🚨 {isEmergency ? 'SAIR' : 'EMERGÊNCIA'}
          </button>
          {!isEmergency && !isPremium && screen === 'HOME' && (
            <button 
              onClick={() => setScreen('PREMIUM')}
              className="text-xs font-bold bg-amber-100 text-amber-700 px-2 py-1 rounded-full flex items-center gap-1"
            >
              <Lock className="w-3 h-3" /> PRO
            </button>
          )}
          {!isEmergency && (
            <button 
              onClick={() => setScreen(screen === 'INFO' ? 'HOME' : 'INFO')}
              className={`p-2 rounded-full transition-colors ${screen === 'INFO' ? 'bg-blue-100 text-blue-600' : 'hover:bg-slate-100 text-slate-400'}`}
            >
              <Info className="w-6 h-6" />
            </button>
          )}
          {!isEmergency && <Activity className="w-6 h-6 text-emerald-500" />}
        </div>
      </header>

      <main className="w-full max-w-md flex-1 relative flex flex-col p-6 overflow-y-auto">
        <AnimatePresence mode="wait">
          {screen === 'HOME' && (
            <motion.div 
              key="home"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex flex-col gap-6 pt-4"
            >
              {/* Branding Card */}
              <div className="bg-gradient-to-br from-blue-600 to-blue-800 rounded-[2.5rem] p-8 text-white shadow-2xl relative overflow-hidden ring-8 ring-blue-100/50">
                <div className="absolute right-[-20px] top-[-20px] opacity-10 rotate-12 scale-150">
                   <Activity className="w-48 h-48" />
                </div>
                <div className="relative z-10">
                  <div className="text-[12px] font-black uppercase tracking-[0.5em] mb-2 opacity-60">Calculadora Médica</div>
                  <h2 className="text-4xl font-black tracking-tighter leading-none">DoseCerta <span className="text-blue-300">Pro</span></h2>
                  <div className="mt-4 flex items-center gap-2">
                    <div className="h-1 w-8 bg-blue-300 rounded-full" />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-blue-200">Cálculo Seguro e Instantâneo</span>
                  </div>
                </div>
              </div>

              {/* Input Section */}
              <div className="bg-white rounded-[2.52rem] p-8 shadow-xl border border-slate-100 space-y-8">
                <div className="grid grid-cols-1 gap-8">
                  <div className="space-y-4">
                    <label className={`text-xs font-black uppercase tracking-[0.3em] flex items-center gap-2 px-1 ${isEmergency ? 'text-red-600' : 'text-slate-400'}`}>
                      👤 Peso do Paciente (kg)
                    </label>
                    <div className="relative">
                      <input 
                        type="number" 
                        inputMode="decimal"
                        value={weight}
                        onChange={(e) => setWeight(e.target.value)}
                        placeholder="0.0"
                        className={`w-full bg-slate-50 border-4 rounded-[2rem] py-8 px-6 text-5xl font-black transition-all outline-none text-center ${
                          isEmergency 
                            ? 'border-red-200 text-red-600 bg-red-50 focus:border-red-500' 
                            : 'border-slate-100 text-slate-900 focus:border-blue-500 focus:bg-white'
                        }`}
                      />
                      {weight && <div className="absolute right-8 top-1/2 -translate-y-1/2 text-slate-300 font-black text-xl italic pointer-events-none">kg</div>}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <label className="text-xs font-black uppercase tracking-[0.3em] text-slate-400 flex items-center gap-2 px-1">
                      🎂 Idade Sugerida (anos)
                    </label>
                    <div className="relative">
                      <input 
                        type="number"
                        value={age}
                        onChange={(e) => setAge(e.target.value)}
                        placeholder="--"
                        className="w-full bg-slate-50 border-4 border-slate-100 rounded-[2rem] py-6 px-6 text-3xl font-black text-slate-700 focus:border-blue-500 focus:bg-white transition-all outline-none text-center"
                      />
                    </div>
                  </div>
                </div>

                <div className="h-px bg-slate-100 mx-[-2rem]" />

                <button 
                  disabled={!weight}
                  onClick={() => setScreen('MED_LIST')}
                  className={`w-full py-6 rounded-[2rem] font-black text-xl shadow-2xl active:scale-95 transition-all flex items-center justify-center gap-3 ${
                    isEmergency 
                      ? 'bg-red-600 text-white shadow-red-200' 
                      : 'bg-blue-600 text-white shadow-blue-200 hover:bg-blue-700'
                  } !opacity-100`}
                >
                   📦 SELECIONAR MEDICAMENTO
                </button>

                <div className="h-px bg-slate-100 mx-[-2rem]" />

                <button 
                  onClick={toggleEmergency}
                  className={`w-full py-5 rounded-[2rem] font-black text-lg transition-all flex items-center justify-center gap-3 border-4 ${
                    isEmergency 
                      ? 'bg-red-50 border-red-500 text-red-600 ring-4 ring-red-100' 
                      : 'bg-white border-slate-100 text-red-500 hover:border-red-100'
                  }`}
                >
                  🚨 MODO EMERGÊNCIA
                </button>

                <div className="h-px bg-slate-100 mx-[-2rem]" />

                <div className="space-y-5 pt-2">
                  <div className="text-[10px] font-black uppercase tracking-[0.4em] text-slate-400 text-center">Acesso rápido:</div>
                  <div className="grid grid-cols-2 gap-4">
                    {[
                      { id: 'ceftriaxona', name: 'Ceftriaxona' },
                      { id: 'dipirona', name: 'Dipirona' },
                      { id: 'vancomicina', name: 'Vancomicina' },
                      { id: 'fentanil', name: 'Fentanil' }
                    ].map(med => (
                      <button
                        key={med.id}
                        onClick={() => {
                          const m = MEDICATIONS.find(item => item.id === med.id);
                          if (m) handleMedSelect(m);
                        }}
                        className="bg-slate-50 border-2 border-slate-100 text-slate-900 px-4 py-4 rounded-[1.5rem] text-sm font-black hover:border-blue-500 hover:text-blue-600 transition-all shadow-sm flex items-center justify-center"
                      >
                        [{med.name}]
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {screen === 'MED_LIST' && (
            <motion.div 
              key="medlist"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="flex flex-col gap-4 pb-10"
            >
              {selectedSituationId && EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.protocol && (
                <div className="bg-red-600 rounded-3xl p-6 text-white shadow-xl shadow-red-200 mb-4 overflow-hidden relative">
                  <div className="absolute right-[-20px] top-[-20px] text-white opacity-10 rotate-12 scale-150">
                    <AlertTriangle className="w-48 h-48" />
                  </div>
                  
                  <div className="flex items-center gap-2 mb-4">
                    <span className="bg-white/20 p-2 rounded-xl backdrop-blur-sm">
                      <Activity className="w-5 h-5" />
                    </span>
                    <h3 className="text-xl font-black uppercase tracking-tight">Protocolo: {EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.name}</h3>
                  </div>

                  <div className="space-y-4 relative z-10">
                    <div className="grid grid-cols-1 gap-2">
                      {EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.protocol?.steps.map((step, i) => (
                        <div key={i} className="flex items-center gap-3 bg-white/10 p-3 rounded-xl border border-white/10 backdrop-blur-sm">
                          <div className="w-6 h-6 bg-white text-red-600 rounded-full flex items-center justify-center text-xs font-black shrink-0">{i+1}</div>
                          <span className="text-sm font-bold">{step}</span>
                        </div>
                      ))}
                    </div>

                    <div className="bg-white/10 p-4 rounded-2xl border border-white/20">
                      <div className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 text-red-200">Medicamento Chave</div>
                      <div className="flex justify-between items-end">
                        <div>
                          <div className="text-lg font-black">{EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.protocol?.mainMedication.name}</div>
                          <div className="text-xs font-bold text-red-100">
                            {EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.protocol?.mainMedication.interval}
                            {EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.protocol?.mainMedication.max && ` (Máx: ${EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.protocol?.mainMedication.max})`}
                            {EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.protocol?.mainMedication.minimo && ` (Mín: ${EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.protocol?.mainMedication.minimo})`}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-2xl font-black">{EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.protocol?.mainMedication.dose}</div>
                        </div>
                      </div>
                    </div>

                    {EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.protocol?.secondLine && (
                      <div className="bg-white/10 p-4 rounded-2xl border border-white/20">
                        <div className="text-[10px] font-black uppercase tracking-[0.2em] mb-2 text-red-200">Segunda Linha</div>
                        <div className="flex justify-between items-end">
                          <div>
                            <div className="text-lg font-black text-red-100">{EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.protocol?.secondLine?.name}</div>
                          </div>
                          <div className="text-right">
                            <div className="text-xl font-black">{EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.protocol?.secondLine?.dose}</div>
                          </div>
                        </div>
                      </div>
                    )}

                    {EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.protocol?.support && (
                      <div className="space-y-2">
                        <div className="text-[10px] font-black uppercase tracking-[0.2em] text-red-200 pl-1">Suporte Adicional</div>
                        <div className="flex flex-wrap gap-2">
                          {EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.protocol?.support?.map((s, i) => (
                            <span key={i} className="bg-white/10 text-white px-3 py-1 rounded-lg text-xs font-bold border border-white/10">
                             {s}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.protocol?.flow && (
                      <div className="space-y-2">
                        <div className="text-[10px] font-black uppercase tracking-[0.2em] text-red-200 pl-1">Fluxo de Decisão</div>
                        {EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.protocol?.flow?.map((f, i) => (
                          <div key={i} className="flex items-start gap-2 text-xs font-bold bg-black/10 p-2 rounded-lg border border-white/5">
                            <ChevronRight className="w-4 h-4 shrink-0 text-red-300" />
                            {f}
                          </div>
                        ))}
                      </div>
                    )}

                    {EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.protocol?.alerts && (
                      <div className="space-y-2">
                         <div className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-200 pl-1">Observações Críticas</div>
                         {EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.protocol?.alerts.map((f, i) => (
                           <div key={i} className="flex items-start gap-2 text-xs font-bold bg-amber-900/20 p-2 rounded-lg border border-amber-500/20 text-amber-50">
                             <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                             {f}
                           </div>
                         ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between px-1">
                <h4 className={`text-xs font-black uppercase tracking-[0.2em] ${isEmergency ? 'text-red-600' : 'text-slate-400'}`}>
                  {isEmergency ? 'Drogas de Manejo' : 'Todos os Medicamentos'}
                </h4>
                {selectedSituationId && (
                   <span className="text-[10px] font-bold bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full">
                     {filteredMeds.length} ITENS
                   </span>
                )}
              </div>

              <div className="relative mb-2">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input 
                  type="text" 
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar medicamento..."
                  className="w-full bg-white border border-slate-200 rounded-xl py-4 pl-12 pr-6 focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all shadow-sm"
                />
              </div>

              <div className="grid gap-3">
                {filteredMeds.map((med) => (
                  <button
                    key={med.id}
                    onClick={() => handleMedSelect(med)}
                    className={`flex items-center justify-between p-5 rounded-2xl border shadow-sm transition-all text-left group ${
                      isEmergency 
                        ? 'bg-white border-red-200 active:bg-red-50' 
                        : 'bg-white border-slate-200 active:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className={`font-black text-xl transition-colors uppercase ${isEmergency ? 'text-red-700' : 'group-hover:text-blue-600'}`}>{med.name}</div>
                      <div className="text-sm text-slate-400 font-medium">{med.presentation}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      {isEmergency ? (
                         <div className="bg-red-600 p-2 rounded-full">
                           <ChevronRight className="w-6 h-6 text-white" />
                         </div>
                      ) : (
                        <>
                          {med.isPremium && !isPremium && (
                            <span className="bg-amber-100 text-amber-700 p-1.5 rounded-lg">
                              <Lock className="w-4 h-4" />
                            </span>
                          )}
                          <ChevronRight className="w-6 h-6 text-slate-300 group-hover:text-blue-500 transition-colors" />
                        </>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {screen === 'RESULT' && result && (
            <motion.div 
              key="result"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex flex-col gap-6 pb-12"
            >
              {isEmergency ? (
                /* Emergency Report Card */
                <div className="bg-white border-[6px] border-red-600 rounded-[2.5rem] p-8 shadow-2xl relative overflow-hidden ring-8 ring-red-100">
                  <div className="absolute top-[-20px] right-[-20px] text-red-600/5 font-black text-[150px] rotate-12 pointer-events-none select-none">
                    {selectedSituationId ? EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.icon : '🚨'}
                  </div>
                  
                  <div className="relative z-10 space-y-8">
                    <div className="flex flex-col items-center text-center">
                      <div className="text-4xl font-black text-red-600 uppercase tracking-tighter mb-1">
                        {selectedSituationId ? EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.name : result.medication.name}
                      </div>
                      <div className="h-1.5 w-20 bg-red-600 rounded-full" />
                    </div>

                    <div className="grid gap-8">
                      <div className="space-y-2">
                        <div className="text-sm font-black text-red-600 uppercase tracking-[0.3em] flex items-center gap-2">
                          <span className="text-xl">🧪</span> DOSE TOTAL:
                        </div>
                        <div className="text-2xl font-black text-slate-900 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                          <span className="text-slate-400">{result.selectedDosePerKg} {result.medication.unit}/kg</span> 
                          <ChevronRight className="inline w-6 h-6 text-red-400 mx-2" />
                          <span className="text-red-600 underline decoration-red-200 decoration-4 underline-offset-4">{result.totalDose.toLocaleString('pt-BR')} {result.medication.unit}</span>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="text-sm font-black text-red-600 uppercase tracking-[0.3em] flex items-center gap-2">
                          <span className="text-xl">💉</span> VOLUME (ML):
                        </div>
                        <div className="text-5xl font-black text-red-700 bg-red-50 p-6 rounded-[2rem] border-2 border-red-100 shadow-inner flex items-center justify-between">
                          <span>{result.volumeInMl.toFixed(2).replace('.', ',')} <span className="text-2xl">mL</span></span>
                          <Droplets className="w-10 h-10 text-red-200" />
                        </div>
                        <div className="text-[10px] font-bold text-slate-400 px-4">Volume a ser aspirado após reconstituição técnica.</div>
                      </div>

                      <div className="space-y-2">
                        <div className="text-sm font-black text-red-600 uppercase tracking-[0.3em] flex items-center gap-2">
                          <span className="text-xl">📦</span> AMPOLAS:
                        </div>
                        <div className="text-2xl font-black text-slate-700 border-2 border-slate-200 p-5 rounded-2xl flex items-center justify-between bg-white">
                          <div className="flex items-center gap-3">
                            <Package className="w-6 h-6 text-slate-300" />
                            <span>{result.presentationCount.toFixed(2).replace('.', ',')} <span className="text-sm text-slate-400 font-bold">und.</span></span>
                          </div>
                          <div className="text-[10px] uppercase font-black text-slate-300 tracking-tighter">{result.medication.presentation}</div>
                        </div>
                      </div>
                    </div>

                    <div className="h-px bg-slate-100 mx-[-2rem]" />

                    <div className="space-y-3">
                      <div className="text-sm font-black text-red-600 uppercase tracking-[0.3em] flex items-center gap-2">
                        <span className="text-xl">⚡</span> AÇÃO IMEDIATA:
                      </div>
                      <div className="bg-red-600 text-white p-5 rounded-2xl font-black text-lg shadow-lg shadow-red-200 flex items-center gap-4">
                        <div className="bg-white/20 p-2 rounded-lg">
                           <Activity className="w-6 h-6" />
                        </div>
                        {selectedSituationId && EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.protocol?.steps[0] 
                          ? EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.protocol?.steps[0] 
                          : 'Administrar via recomendada imediatamente'}
                      </div>
                    </div>

                    <div className="h-px bg-slate-100 mx-[-2rem]" />

                    <div className="space-y-3">
                      <div className="text-sm font-black text-red-600 uppercase tracking-[0.3em] flex items-center gap-2">
                        <span className="text-xl">⚠️</span> ALERTAS:
                      </div>
                      <div className="grid gap-2">
                        {[...result.activeAlerts, ...(selectedSituationId ? EMERGENCY_SITUATIONS.find(s => s.id === selectedSituationId)?.protocol?.alerts || [] : [])].map((alert, i) => (
                          <div key={i} className="flex items-start gap-3 bg-amber-50 text-amber-900 p-4 rounded-xl border border-amber-100 text-sm font-bold">
                            <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                            {alert}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* Regular Result UI */
                <div className="space-y-6">
                  <div className={`p-8 rounded-[2.5rem] shadow-2xl flex flex-col items-center text-center transition-colors duration-500 bg-blue-600 shadow-blue-200 relative overflow-hidden`}>
                    <div className="absolute top-0 right-0 p-8 opacity-10">
                      <Droplets className="w-24 h-24 text-white" />
                    </div>
                    
                    <div className="relative z-10 w-full">
                      <div className="text-blue-200 text-[10px] font-black uppercase tracking-[0.4em] mb-4">Dose Recomendada</div>
                      <div className="text-6xl font-black text-white mb-2 tracking-tighter">
                        {result.totalDose.toLocaleString('pt-BR')} <span className="text-xl font-bold opacity-60">{result.medication.unit}{result.medication.isContinuous ? '/kg/min' : ''}</span>
                      </div>
                      <div className="h-1.5 w-12 bg-blue-400 rounded-full mx-auto mt-4 mb-6" />
                      
                      <div className="flex gap-2 mb-6">
                        <button 
                          onClick={shareResult}
                          className="flex-1 bg-white/10 hover:bg-white/20 p-3 rounded-2xl border border-white/20 text-white text-xs font-black flex items-center justify-center gap-2 transition-all"
                        >
                          <Activity className="w-4 h-4" /> COMPARTILHAR
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-4 w-full">
                        <div className="bg-white/10 backdrop-blur-md p-6 rounded-3xl border border-white/20 flex flex-col items-center">
                          <div className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-200 mb-2">DOSE TOTAL</div>
                          <div className="text-2xl font-black text-white">
                            {result.totalDose.toLocaleString('pt-BR')} {result.medication.unit}
                          </div>
                        </div>

                        <div className="bg-white/20 backdrop-blur-md p-6 rounded-3xl border border-white/30 flex flex-col items-center shadow-lg">
                          <div className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-100 mb-2">VOLUME (ML)</div>
                          <div className="text-4xl font-black text-white flex items-center gap-3">
                            <Droplets className="w-8 h-8 text-blue-300" />
                            {result.volumeInMl.toFixed(2).replace('.', ',')} <span className="text-lg font-bold opacity-70">mL</span>
                          </div>
                        </div>

                        <div className="bg-black/10 backdrop-blur-sm p-5 rounded-3xl border border-white/10 flex flex-col items-center">
                          <div className="text-[10px] font-black uppercase tracking-[0.3em] text-blue-300 mb-2">AMPOLAS</div>
                          <div className="text-xl font-black text-white flex items-center gap-2">
                            <Package className="w-5 h-5 text-blue-400" />
                            {result.presentationCount.toFixed(2).replace('.', ',')} <span className="text-xs opacity-60">und.</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {!isEmergency && (
                <div className="grid gap-3">
                  <div className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center gap-4">
                    <div className="w-12 h-12 bg-slate-50 border border-slate-100 rounded-xl flex items-center justify-center">
                      <Clock className="w-6 h-6 text-slate-400" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-400 uppercase tracking-tighter">Intervalo Recomendado</div>
                      <div className="font-bold text-lg">{result.medication.interval}</div>
                    </div>
                  </div>

                  {result.medication.reconstitutionSubstance && (
                    <div className="bg-emerald-50 p-5 rounded-2xl border border-emerald-100 flex items-center gap-4">
                      <div className="w-12 h-12 bg-white rounded-xl shadow-sm flex items-center justify-center">
                        <Droplets className="w-6 h-6 text-emerald-600" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-emerald-600 uppercase tracking-tighter">Reconstituição</div>
                        <div className="font-bold text-lg">{result.medication.reconstitutionVolume} mL <span className="text-emerald-700/60 text-sm font-medium">de {result.medication.reconstitutionSubstance}</span></div>
                      </div>
                    </div>
                  )}

                  <div className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center gap-4">
                    <div className="w-12 h-12 bg-slate-50 rounded-xl flex items-center justify-center">
                      <Droplets className="w-6 h-6 text-blue-600" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-400 uppercase tracking-tighter">Diluição Padrão</div>
                      <div className="font-bold text-lg">{result.dilutionVolume > 0 ? `${result.dilutionVolume} mL` : 'N/A'} <span className="text-slate-500 text-sm font-medium">({result.medication.dilutionBase})</span></div>
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center gap-4">
                    <div className="w-12 h-12 bg-slate-50 rounded-xl flex items-center justify-center text-amber-600">
                      <Clock className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-400 uppercase tracking-tighter">Tempo de Infusão</div>
                      <div className="font-bold text-lg">{result.medication.infusionTime}</div>
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-2xl border border-slate-200 flex items-center gap-4">
                    <div className="w-12 h-12 bg-slate-50 rounded-xl flex items-center justify-center">
                      <Package className="w-6 h-6 text-blue-600" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-400 uppercase tracking-tighter">Apresentação / Uso</div>
                      <div className="font-bold text-lg">{result.presentationCount} <span className="text-slate-500 text-sm font-medium">Unidade(s)</span></div>
                      <div className="text-xs text-slate-500">{result.medication.presentation}</div>
                    </div>
                  </div>
                </div>
              )}

              {!isEmergency && result.activeAlerts.length > 0 && (
                <div className="space-y-3">
                  <h3 className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">
                    <AlertTriangle className="w-4 h-4 text-amber-500" /> Alertas e Observações
                  </h3>
                  {result.activeAlerts.map((alert, i) => (
                    <div key={i} className="bg-white p-4 rounded-xl border-l-4 border-amber-400 shadow-sm text-sm font-medium text-slate-700">
                      {alert}
                    </div>
                  ))}
                </div>
              )}

              <button 
                onClick={() => setScreen('HOME')}
                className={`mt-4 w-full py-6 rounded-[2rem] text-white font-black text-xl shadow-2xl active:scale-95 transition-all flex items-center justify-center gap-3 ${
                  isEmergency ? 'bg-red-600 shadow-red-200' : 'bg-blue-600 shadow-blue-200'
                }`}
              >
                {isEmergency ? 'COMPLETO • NOVO CASO' : 'Novo Cálculo'}
              </button>
            </motion.div>
          )}

          {screen === 'INFO' && (
            <motion.div 
              key="info"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex flex-col gap-6"
            >
              <div className="bg-white rounded-[2.5rem] p-8 shadow-xl border border-slate-100 space-y-6">
                <div className="flex items-center gap-4 mb-2">
                  <div className="w-12 h-12 bg-blue-100 rounded-2xl flex items-center justify-center text-blue-600">
                    <Info className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-2xl font-black text-slate-900 leading-tight">Sobre / Informações</h2>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">DoseCerta Pro</div>
                  </div>
                </div>

                <div className="space-y-4 text-slate-600 leading-relaxed text-sm">
                  <p>
                    O <span className="font-bold text-blue-600">DoseCerta Pro</span> é uma ferramenta de alta precisão desenvolvida para auxiliar profissionais de saúde na beira do leito.
                  </p>
                  
                  <div className="grid gap-3 py-2">
                    {[
                      { icon: <Weight className="w-4 h-4" />, text: 'Cálculos baseados em peso precisos' },
                      { icon: <Activity className="w-4 h-4" />, text: 'Suporte para infusões contínuas (mcg/kg/min)' },
                      { icon: <AlertTriangle className="w-4 h-4" />, text: 'Protocolos de emergência integrados (PALS/ACLS)' },
                      { icon: <Package className="w-4 h-4" />, text: 'Informações de diluição e estabilidade' }
                    ].map((feature, i) => (
                      <div key={i} className="flex items-center gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
                        <div className="text-blue-500">{feature.icon}</div>
                        <span className="font-semibold text-xs text-slate-700">{feature.text}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="h-px bg-slate-100 mx-[-2rem]" />

                <div className="space-y-4">
                   <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 flex items-center gap-2">
                     <Shield className="w-3 h-3" /> Termos de Uso
                   </h3>
                   <div className="text-[11px] leading-relaxed text-slate-500 bg-slate-50 p-4 rounded-2xl border border-slate-100 italic">
                     "Este aplicativo é estritamente uma ferramenta de suporte. Os cálculos devem ser validados por profissionais habilitados. O uso indevido é de responsabilidade integral do usuário."
                   </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                    <div className="text-[8px] font-black uppercase tracking-widest text-slate-400 mb-1">Versão do App</div>
                    <div className="text-xs font-bold text-slate-700">v1.2.0 • Build Pro</div>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                    <div className="text-[8px] font-black uppercase tracking-widest text-slate-400 mb-1">Direitos Autorais</div>
                    <div className="text-xs font-bold text-slate-700">© 2026 Rodrigo Xavier</div>
                  </div>
                </div>

                <div className="h-px bg-slate-100 mx-[-2rem]" />

                <div className="space-y-4">
                   <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 flex items-center gap-2">
                     <Lock className="w-3 h-3" /> Segurança
                   </h3>
                   <div className="flex items-center gap-4 bg-emerald-50 p-4 rounded-2xl border border-emerald-100">
                     <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                     <div className="text-[11px] font-bold text-emerald-800">Processamento 100% local e privado.</div>
                   </div>
                </div>
              </div>

              <button 
                onClick={() => setScreen('HOME')}
                className="w-full py-5 bg-slate-900 text-white rounded-[2rem] font-bold shadow-xl active:scale-95 transition-all text-sm uppercase tracking-widest"
              >
                Voltar ao Início
              </button>
            </motion.div>
          )}

          {screen === 'PREMIUM' && (
            <motion.div 
              key="premium"
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 50 }}
              className="flex flex-col gap-8 items-center text-center pt-8"
            >
              <div className="w-20 h-20 bg-amber-100 rounded-3xl flex items-center justify-center mb-2">
                <CreditCard className="w-10 h-10 text-amber-600" />
              </div>

              <div>
                <h2 className="text-3xl font-black text-slate-900 mb-2 italic">DoseCerta <span className="text-blue-600">PRO</span></h2>
                <p className="text-slate-500 max-w-[280px]">Libere todos os medicamentos e funcionalidades avançadas.</p>
              </div>

              <div className="w-full space-y-3">
                {[
                  'Acesso a +100 medicamentos',
                  'Cálculo de ajuste renal automático',
                  'Protocolos pediátricos avançados',
                  'Suporte offline prioritário'
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3 bg-white p-4 rounded-2xl border border-slate-100 shadow-sm text-left">
                    <CheckCircle2 className="w-5 h-5 text-emerald-500 flex-shrink-0" />
                    <span className="font-semibold text-slate-700 text-sm">{item}</span>
                  </div>
                ))}
              </div>

              <div className="w-full pt-4">
                <button 
                  onClick={() => {
                    setIsPremium(true);
                    setScreen('MED_LIST');
                  }}
                  className="w-full bg-amber-500 text-white font-black py-5 rounded-2xl shadow-lg shadow-amber-200 text-xl active:scale-95 transition-all"
                >
                  ASSINAR AGORA
                </button>
                <p className="text-xs text-slate-400 mt-4">R$ 19,90 / mês • Cancele quando quiser</p>
              </div>

              <button 
                onClick={() => setScreen('MED_LIST')}
                className="text-slate-400 font-bold text-sm hover:text-slate-600 transition-colors"
              >
                Continuar na versão básica
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer Branding */}
      <footer className="w-full max-w-md p-10 text-center text-slate-400 border-t border-slate-100/50 mt-auto">
        <div className="text-[10px] font-bold uppercase tracking-[0.2em]">
          <p>© 2026 DoseCerta Pro. Todos os direitos reservados.</p>
          <p className="mt-2 opacity-50">Farmácia Hospitalar • Brasil</p>
        </div>
      </footer>
    </div>
  );
}
