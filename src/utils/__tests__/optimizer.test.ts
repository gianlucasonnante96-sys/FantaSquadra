import { describe, it, expect } from 'vitest';
import { optimizeFormation, getAvailableModules } from '../optimizer';
import { giocatore, rosaCompleta, regole } from './helpers';

const contaRuoli = (slots: { player: { role: string } }[]) =>
  slots.reduce<Record<string, number>>((acc, s) => ({ ...acc, [s.player.role]: (acc[s.player.role] ?? 0) + 1 }), {});

describe('optimizeFormation', () => {
  it('offre anche 4-5-1 e 5-4-1', () => {
    expect(getAvailableModules()).toEqual(expect.arrayContaining(['4-5-1', '5-4-1']));
  });

  it('ogni formazione ha 11 titolari coerenti col modulo e nessun doppione', () => {
    const { formations } = optimizeFormation(rosaCompleta(), regole);
    expect(formations).toHaveLength(regole.moduliConsentiti.length);
    for (const f of formations) {
      const [d, c, a] = f.modulo.split('-').map(Number);
      expect(contaRuoli(f.slots)).toEqual({ P: 1, D: d, C: c, A: a });
      const ids = [...f.slots, ...f.bench].map(s => s.player.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('le formazioni sono ordinate per punteggio', () => {
    const { formations, best } = optimizeFormation(rosaCompleta(), regole);
    for (let i = 1; i < formations.length; i++) {
      expect(formations[i - 1].totalScore).toBeGreaterThanOrEqual(formations[i].totalScore);
    }
    expect(best).toBe(formations[0]);
  });

  it('un giocatore bloccato è sempre titolare', () => {
    const rosa = rosaCompleta();
    const peggiorAttaccante = rosa.filter(p => p.role === 'A').slice(-1)[0];
    const { formations } = optimizeFormation(rosa, regole, { bloccati: [peggiorAttaccante.id] });
    for (const f of formations) {
      const slot = f.slots.find(s => s.player.id === peggiorAttaccante.id);
      expect(slot?.locked).toBe(true);
    }
  });

  it('scarta i moduli in cui i bloccati non entrano', () => {
    const rosa = rosaCompleta();
    const attaccanti = rosa.filter(p => p.role === 'A').slice(0, 3).map(p => p.id);
    const { formations } = optimizeFormation(rosa, regole, { bloccati: attaccanti });
    expect(formations.map(f => f.modulo).sort()).toEqual(['3-4-3', '4-3-3']);
  });

  it('se i bloccati non entrano in nessun modulo, li ignora e lo spiega', () => {
    const rosa = rosaCompleta();
    const attaccanti = rosa.filter(p => p.role === 'A').slice(0, 4).map(p => p.id);
    const { formations } = optimizeFormation(rosa, regole, { bloccati: attaccanti });
    expect(formations.length).toBeGreaterThan(0);
    expect(formations[0].explanation).toMatch(/blocchi ignorati/);
  });

  it('un giocatore escluso non è né titolare né in panchina', () => {
    const rosa = rosaCompleta();
    const migliore = rosa.find(p => p.role === 'A')!;
    const { formations } = optimizeFormation(rosa, regole, { esclusi: [migliore.id] });
    for (const f of formations) {
      expect([...f.slots, ...f.bench].some(s => s.player.id === migliore.id)).toBe(false);
    }
  });

  it('rispetta il numero di panchinari e tiene almeno un giocatore per ruolo', () => {
    const { formations } = optimizeFormation(rosaCompleta(), { ...regole, panchinari: 7 });
    for (const f of formations) {
      expect(f.bench).toHaveLength(7);
      expect(new Set(f.bench.map(s => s.player.role))).toEqual(new Set(['P', 'D', 'C', 'A']));
      // ordinata per ruolo P, D, C, A
      const ordine = f.bench.map(s => 'PDCA'.indexOf(s.player.role));
      expect([...ordine].sort((a, b) => a - b)).toEqual(ordine);
    }
  });

  it('senza limite mette in panchina tutti i rimasti', () => {
    const rosa = rosaCompleta();
    const { best } = optimizeFormation(rosa, regole);
    expect(best.bench).toHaveLength(rosa.length - 11);
  });

  it('in panchina preferisce chi gioca a chi ha una fantamedia alta ma non gioca', () => {
    const rosa = [
      ...rosaCompleta(),
      giocatore('A', 9, { titolarita: 0 }),
      giocatore('A', 6, { titolarita: 95 }),
    ];
    const titolareSicuro = rosa[rosa.length - 1];
    const nonGioca = rosa[rosa.length - 2];
    const { best } = optimizeFormation(rosa, regole);
    const ids = best.bench.map(s => s.player.id);
    expect(ids.indexOf(titolareSicuro.id)).toBeGreaterThanOrEqual(0);
    expect(ids.indexOf(titolareSicuro.id)).toBeLessThan(ids.indexOf(nonGioca.id));
  });
});
