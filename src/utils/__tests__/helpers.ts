import { LeagueRules, Player, Role } from '../../types';

let contatore = 0;

/** Giocatore finto senza avversario (così forza squadra e calendario non influiscono). */
export function giocatore(role: Role, fantamedia: number, extra: Partial<Player> = {}): Player {
  contatore++;
  return {
    id: `g${contatore}`,
    name: 'Test',
    surname: `${role}${contatore}`,
    team: 'Squadra Test',
    role,
    fantamedia,
    mediaVoto: 6,
    partiteGiocate: 10,
    titolarita: 90,
    forma: [],
    inCasa: true,
    avversario: '',
    difficoltaAvversario: 3,
    cleanSheetOdds: 0.3,
    isStarter: true,
    ...extra,
  };
}

/** Rosa classica da 25: 3 P, 8 D, 8 C, 6 A con fantamedie decrescenti. */
export function rosaCompleta(): Player[] {
  const rosa: Player[] = [];
  const conta: Record<Role, number> = { P: 3, D: 8, C: 8, A: 6 };
  const base: Record<Role, number> = { P: 5, D: 6.5, C: 7, A: 8 };
  for (const role of ['P', 'D', 'C', 'A'] as Role[]) {
    for (let i = 0; i < conta[role]; i++) rosa.push(giocatore(role, base[role] - i * 0.2));
  }
  return rosa;
}

export const regole: LeagueRules = {
  modificatoreDifesa: 'off',
  modificatoreCustom: [],
  bonusImbattibilita: 'off',
  moduliConsentiti: ['3-4-3', '3-5-2', '4-3-3', '4-4-2', '4-5-1', '5-3-2', '5-4-1'],
  assist: '1',
  golSubito: -1,
  rigoreParato: 3,
  rigoreSbagliato: -3,
};
