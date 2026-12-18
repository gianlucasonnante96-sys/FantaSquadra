// Sigle delle squadre di Serie A (come su Fantacalcio.it), in un unico posto.
// Quando cambiano le squadre della stagione basta aggiornare questa tabella.

export const SIGLA_TO_NOME: Record<string, string> = {
  ATA: 'Atalanta', BOL: 'Bologna', CAG: 'Cagliari', COM: 'Como',
  FIO: 'Fiorentina', FRO: 'Frosinone', GEN: 'Genoa', INT: 'Inter',
  JUV: 'Juventus', LAZ: 'Lazio', LEC: 'Lecce', MIL: 'Milan',
  MON: 'Monza', NAP: 'Napoli', PAR: 'Parma', ROM: 'Roma',
  SAS: 'Sassuolo', TOR: 'Torino', UDI: 'Udinese', VEN: 'Venezia',
};

export const NOME_TO_SIGLA: Record<string, string> = Object.fromEntries(
  Object.entries(SIGLA_TO_NOME).map(([sigla, nome]) => [nome, sigla])
);

/** Sigla di una squadra; per squadre non in tabella usa le prime 3 lettere. */
export function siglaSquadra(nome: string): string {
  return NOME_TO_SIGLA[nome] || nome.substring(0, 3).toUpperCase();
}

/** Nome completo da una sigla, oppure null se non è una sigla nota. */
export function nomeDaSigla(sigla: string): string | null {
  return SIGLA_TO_NOME[sigla.trim().toUpperCase()] ?? null;
}
