import { describe, it, expect } from 'vitest';
import {
  calculateExpectedScore,
  calculateModificatoreBonus,
  calcolaVotoPagellaAtteso,
} from '../scoring';
import { FormationSlot, LeagueRules, Player } from '../../types';
import { giocatore, regole } from './helpers';

const slot = (p: Player): FormationSlot => ({ player: p, expectedScore: calculateExpectedScore(p, regole), position: p.role });

const conModificatore: LeagueRules = { ...regole, modificatoreDifesa: 'standard' };

function reparto(mediaVoto: number, difensori = 4) {
  const portiere = slot(giocatore('P', 4.8, { mediaVoto, partiteGiocate: 15 }));
  const difesa = Array.from({ length: difensori }, () => slot(giocatore('D', 6, { mediaVoto, partiteGiocate: 15 })));
  return { portiere, difesa };
}

describe('voto previsto', () => {
  it('chi non gioca vale meno di chi gioca', () => {
    const gioca = giocatore('A', 7.5, { titolarita: 95 });
    const panchina = giocatore('A', 7.5, { titolarita: 10 });
    expect(calculateExpectedScore(gioca, regole)).toBeGreaterThan(calculateExpectedScore(panchina, regole));
  });

  it('con poche partite la fantamedia conta meno', () => {
    const pochi = giocatore('A', 10, { partiteGiocate: 1 });
    const tanti = giocatore('A', 10, { partiteGiocate: 15 });
    expect(calculateExpectedScore(tanti, regole)).toBeGreaterThan(calculateExpectedScore(pochi, regole));
  });
});

describe('voto in pagella atteso', () => {
  it('usa la media voto, non la fantamedia', () => {
    const portiere = giocatore('P', 4.0, { mediaVoto: 6.6, partiteGiocate: 15 });
    expect(calcolaVotoPagellaAtteso(portiere)).toBeGreaterThan(6.4);
  });

  it('va verso 6 se il giocatore probabilmente non gioca', () => {
    const p = giocatore('D', 6, { mediaVoto: 7, partiteGiocate: 15, titolarita: 0 });
    expect(calcolaVotoPagellaAtteso(p)).toBeCloseTo(6, 5);
  });
});

describe('modificatore difesa', () => {
  it('è 0 se disattivato', () => {
    const { portiere, difesa } = reparto(7);
    expect(calculateModificatoreBonus(difesa, portiere, regole)).toBe(0);
  });

  it('è 0 con la difesa a 3', () => {
    const { portiere, difesa } = reparto(7, 3);
    expect(calculateModificatoreBonus(difesa, portiere, conModificatore)).toBe(0);
  });

  it('cresce con i voti in pagella attesi', () => {
    const bassa = reparto(5.8);
    const media = reparto(6.3);
    const alta = reparto(6.9);
    const b = calculateModificatoreBonus(bassa.difesa, bassa.portiere, conModificatore);
    const m = calculateModificatoreBonus(media.difesa, media.portiere, conModificatore);
    const a = calculateModificatoreBonus(alta.difesa, alta.portiere, conModificatore);
    expect(b).toBeLessThan(m);
    expect(m).toBeLessThan(a);
    expect(a).toBeLessThanOrEqual(6);
    expect(b).toBeGreaterThanOrEqual(0);
  });

  it('non penalizza il portiere per i malus della fantamedia', () => {
    // Prima il modificatore usava il fantavoto atteso (portiere ~4.8) e dava quasi sempre 0
    const { portiere, difesa } = reparto(6.4);
    expect(calculateModificatoreBonus(difesa, portiere, conModificatore)).toBeGreaterThan(1);
  });

  it('usa le soglie personalizzate', () => {
    const { portiere, difesa } = reparto(6.4);
    const custom: LeagueRules = {
      ...regole,
      modificatoreDifesa: 'custom',
      modificatoreCustom: [{ threshold: 5, bonus: 2 }],
    };
    expect(calculateModificatoreBonus(difesa, portiere, custom)).toBeCloseTo(2, 1);
  });
});
