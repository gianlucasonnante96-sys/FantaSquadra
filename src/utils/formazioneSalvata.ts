import { Formation, Player } from '../types';

// ============================================================
// TESTO DA COPIARE
// ============================================================

/** Nome come nel listone: "Krstovic", "Paz N." (il listone mette il cognome in name e l'iniziale in surname). */
export function nomeBreve(p: Player): string {
  return `${p.name ?? ''} ${p.surname ?? ''}`.trim() || '?';
}

/** Formazione in testo semplice, pronta da incollare nell'app della lega o in chat. */
export function formazioneInTesto(formation: Formation, giornata: number): string {
  const perRuolo = (ruolo: Player['role']) =>
    formation.slots.filter(s => s.player.role === ruolo).map(s => nomeBreve(s.player)).join(', ');

  const righe = [
    `Giornata ${giornata} – ${formation.modulo}`,
    `P: ${perRuolo('P')}`,
    `D: ${perRuolo('D')}`,
    `C: ${perRuolo('C')}`,
    `A: ${perRuolo('A')}`,
  ];
  if (formation.bench.length > 0) {
    righe.push(
      'Panchina: ' +
        formation.bench.map((s, i) => `${i + 1}. ${nomeBreve(s.player)} (${s.player.role})`).join(', ')
    );
  }
  return righe.join('\n');
}

// ============================================================
// FORMAZIONE SALVATA E AVVISI DI CAMBIAMENTO
// ============================================================

export interface GiocatoreSalvato {
  id: string;
  nome: string;
  titolarita: number;
  infortunato: boolean;
}

export interface FormazioneSalvata {
  giornata: number;
  modulo: string;
  salvataIl: string;
  titolari: GiocatoreSalvato[];
}

export function creaFormazioneSalvata(
  formation: Formation,
  giornata: number,
  isInfortunato: (p: Player) => boolean
): FormazioneSalvata {
  return {
    giornata,
    modulo: formation.modulo,
    salvataIl: new Date().toISOString(),
    titolari: formation.slots.map(s => ({
      id: s.player.id,
      nome: nomeBreve(s.player),
      titolarita: s.player.titolarita ?? 50,
      infortunato: isInfortunato(s.player),
    })),
  };
}

/** Calo di titolarità (in punti percentuali) oltre il quale si avvisa. */
export const SOGLIA_CALO_TITOLARITA = 20;

/**
 * Confronta la formazione salvata con i dati aggiornati della rosa e
 * restituisce un messaggio per ogni titolare la cui situazione è peggiorata.
 */
export function cambiamentiDallaFormazioneSalvata(
  salvata: FormazioneSalvata,
  rosaAttuale: Player[],
  isInfortunato: (p: Player) => boolean
): string[] {
  const perId = new Map(rosaAttuale.filter(Boolean).map(p => [p.id, p]));
  const avvisi: string[] = [];

  for (const g of salvata.titolari) {
    const attuale = perId.get(g.id);
    if (!attuale) {
      avvisi.push(`${g.nome} non è più nella tua rosa`);
      continue;
    }
    if (!g.infortunato && isInfortunato(attuale)) {
      avvisi.push(`${g.nome} risulta infortunato o in dubbio`);
      continue;
    }
    const ora = attuale.titolarita ?? 50;
    if (g.titolarita - ora >= SOGLIA_CALO_TITOLARITA) {
      avvisi.push(`${g.nome}: titolarità scesa dal ${g.titolarita}% al ${ora}%`);
    }
  }
  return avvisi;
}
