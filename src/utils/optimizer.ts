
import { Player, LeagueRules, Formation, FormationSlot } from '../types';
import { calculateExpectedScore, calculateModificatoreBonus, calcolaProbabilitaGioca, calcolaVotoSeGioca } from './scoring';

interface ModuleConfig {
  name: string;
  positions: { role: 'P' | 'D' | 'C' | 'A'; count: number; label: string }[];
}

const MODULES: ModuleConfig[] = [
  { name: '4-3-3', positions: [
    { role: 'P', count: 1, label: 'POR' },
    { role: 'D', count: 4, label: 'DIF' },
    { role: 'C', count: 3, label: 'CEN' },
    { role: 'A', count: 3, label: 'ATT' },
  ]},
  { name: '3-4-3', positions: [
    { role: 'P', count: 1, label: 'POR' },
    { role: 'D', count: 3, label: 'DIF' },
    { role: 'C', count: 4, label: 'CEN' },
    { role: 'A', count: 3, label: 'ATT' },
  ]},
  { name: '4-4-2', positions: [
    { role: 'P', count: 1, label: 'POR' },
    { role: 'D', count: 4, label: 'DIF' },
    { role: 'C', count: 4, label: 'CEN' },
    { role: 'A', count: 2, label: 'ATT' },
  ]},
  { name: '5-3-2', positions: [
    { role: 'P', count: 1, label: 'POR' },
    { role: 'D', count: 5, label: 'DIF' },
    { role: 'C', count: 3, label: 'CEN' },
    { role: 'A', count: 2, label: 'ATT' },
  ]},
  { name: '3-5-2', positions: [
    { role: 'P', count: 1, label: 'POR' },
    { role: 'D', count: 3, label: 'DIF' },
    { role: 'C', count: 5, label: 'CEN' },
    { role: 'A', count: 2, label: 'ATT' },
  ]},
  { name: '4-5-1', positions: [
    { role: 'P', count: 1, label: 'POR' },
    { role: 'D', count: 4, label: 'DIF' },
    { role: 'C', count: 5, label: 'CEN' },
    { role: 'A', count: 1, label: 'ATT' },
  ]},
  { name: '5-4-1', positions: [
    { role: 'P', count: 1, label: 'POR' },
    { role: 'D', count: 5, label: 'DIF' },
    { role: 'C', count: 4, label: 'CEN' },
    { role: 'A', count: 1, label: 'ATT' },
  ]},
];

export interface OpzioniOttimizzazione {
  /** Giocatori da schierare per forza titolari (id). */
  bloccati?: string[];
  /** Giocatori da non schierare né mettere in panchina (id). */
  esclusi?: string[];
}

type PlayerConScore = { player: Player; votoPrevisto: number; valorePanchina: number };

const ORDINE_RUOLI = ['P', 'D', 'C', 'A'] as const;

/**
 * Sceglie la panchina tra i giocatori rimasti.
 * Un panchinaro conta solo se entra al posto di un titolare: vale quanto
 * "probabilità che giochi × voto se gioca". Con una panchina corta si garantisce
 * almeno un giocatore per ruolo (prima il portiere), poi si riempie per valore.
 */
function scegliPanchina(rimasti: PlayerConScore[], limite: number | undefined): PlayerConScore[] {
  const ordinati = [...rimasti].sort((a, b) => b.valorePanchina - a.valorePanchina);
  const max = limite && limite > 0 ? limite : ordinati.length;

  const scelti: PlayerConScore[] = [];
  const presi = new Set<string>();
  if (max >= ORDINE_RUOLI.length) {
    for (const ruolo of ORDINE_RUOLI) {
      const migliore = ordinati.find(r => r.player.role === ruolo);
      if (migliore && scelti.length < max) {
        scelti.push(migliore);
        presi.add(migliore.player.id);
      }
    }
  }
  for (const r of ordinati) {
    if (scelti.length >= max) break;
    if (!presi.has(r.player.id)) {
      scelti.push(r);
      presi.add(r.player.id);
    }
  }

  // Ordine finale: per ruolo (P, D, C, A), dentro il ruolo dal più utile
  return scelti.sort((a, b) => {
    const ra = ORDINE_RUOLI.indexOf(a.player.role);
    const rb = ORDINE_RUOLI.indexOf(b.player.role);
    return ra !== rb ? ra - rb : b.valorePanchina - a.valorePanchina;
  });
}

export function optimizeFormation(
  roster: Player[],
  rules: LeagueRules,
  opzioni: OpzioniOttimizzazione = {}
): { formations: Formation[]; best: Formation } {
  const allowedModules = MODULES.filter(m => rules.moduliConsentiti.includes(m.name));
  const bloccati = new Set(opzioni.bloccati ?? []);
  const esclusi = new Set(opzioni.esclusi ?? []);

  // Calcola Voto Previsto per tutti i giocatori (gli esclusi non si considerano)
  const playersWithScore: PlayerConScore[] = roster
    .filter(p => p && !esclusi.has(p.id))
    .map(p => ({
      player: p,
      votoPrevisto: calculateExpectedScore(p, rules),
      valorePanchina: calcolaProbabilitaGioca(p) * calcolaVotoSeGioca(p, rules),
    }));

  const costruisci = (module: ModuleConfig, rispettaBlocchi: boolean): Formation | null => {
    const slots: FormationSlot[] = [];
    const usedIds = new Set<string>();
    let totalScore = 0;

    for (const pos of module.positions) {
      const delRuolo = playersWithScore
        .filter(ps => ps.player.role === pos.role)
        .sort((a, b) => b.votoPrevisto - a.votoPrevisto);
      const forzati = rispettaBlocchi ? delRuolo.filter(ps => bloccati.has(ps.player.id)) : [];
      if (forzati.length > pos.count) return null; // troppi bloccati per questo modulo

      const liberi = delRuolo.filter(ps => !forzati.includes(ps));
      const selected = [...forzati, ...liberi.slice(0, pos.count - forzati.length)];

      for (const sel of selected) {
        usedIds.add(sel.player.id);
        slots.push({
          player: sel.player,
          expectedScore: sel.votoPrevisto,
          position: pos.label,
          locked: bloccati.has(sel.player.id),
        });
        totalScore += sel.votoPrevisto;
      }
    }

    const defenders = slots.filter(s => s.player.role === 'D');
    const goalkeeper = slots.find(s => s.player.role === 'P') || null;
    const modificatoreBonus = calculateModificatoreBonus(defenders, goalkeeper, rules);

    const bench: FormationSlot[] = scegliPanchina(
      playersWithScore.filter(ps => !usedIds.has(ps.player.id)),
      rules.panchinari
    ).map(r => ({ player: r.player, expectedScore: r.votoPrevisto, position: r.player.role }));

    return {
      modulo: module.name,
      slots,
      bench,
      totalScore: totalScore + modificatoreBonus,
      modificatoreBonus,
      explanation: generateExplanation(module.name, slots, modificatoreBonus, rules),
    };
  };

  let formations = allowedModules
    .map(m => costruisci(m, true))
    .filter((f): f is Formation => f !== null);

  // Se i giocatori bloccati non entrano in nessun modulo consentito, si ignorano i blocchi
  if (formations.length === 0 && bloccati.size > 0) {
    formations = allowedModules
      .map(m => costruisci(m, false))
      .filter((f): f is Formation => f !== null)
      .map(f => ({
        ...f,
        explanation: '⚠️ I giocatori bloccati non entrano in nessun modulo consentito: blocchi ignorati. ' + f.explanation,
      }));
  }

  formations.sort((a, b) => b.totalScore - a.totalScore);

  return { formations, best: formations[0] };
}

function generateExplanation(
  modulo: string,
  slots: FormationSlot[],
  modificatoreBonus: number,
  rules: LeagueRules
): string {
  const defenders = slots.filter(s => s.player.role === 'D');
  const attackers = slots.filter(s => s.player.role === 'A');
  const midfielders = slots.filter(s => s.player.role === 'C');

  let explanation = `Il modulo ${modulo} è stato selezionato come ottimale. `;

  if (modificatoreBonus > 0) {
    explanation += `La difesa garantisce un bonus modificatore di +${modificatoreBonus.toFixed(1)} punti attesi grazie ai voti previsti di portiere e difensori. `;
  }

  // Find best performer
  const bestPerformer = [...slots].sort((a, b) => b.expectedScore - a.expectedScore)[0];
  explanation += `Il giocatore con il voto previsto più alto è ${bestPerformer.player.name} ${bestPerformer.player.surname} (${bestPerformer.player.team}) con voto previsto di ${bestPerformer.expectedScore.toFixed(1)}. `;

  // Home advantage
  const homePlayers = slots.filter(s => s.player.inCasa);
  if (homePlayers.length > 6) {
    explanation += `La maggior parte della formazione gioca in casa, garantendo un vantaggio di rendimento. `;
  }

  // Easy matches
  const easyMatches = slots.filter(s => s.player.difficoltaAvversario <= 2);
  if (easyMatches.length > 4) {
    explanation += `Ben ${easyMatches.length} titolari affrontano avversari con difficoltà bassa. `;
  }

  if (rules.bonusImbattibilita !== 'off') {
    const gk = slots.find(s => s.player.role === 'P');
    if (gk && gk.player.cleanSheetOdds > 0.4) {
      explanation += `Il portiere ha buone probabilità di clean sheet (${(gk.player.cleanSheetOdds * 100).toFixed(0)}%).`;
    }
  }

  return explanation;
}

export function getAvailableModules(): string[] {
  return MODULES.map(m => m.name);
}
