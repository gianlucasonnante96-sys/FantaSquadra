import { describe, it, expect } from 'vitest';
import { optimizeFormation } from '../optimizer';
import {
  formazioneInTesto,
  creaFormazioneSalvata,
  cambiamentiDallaFormazioneSalvata,
} from '../formazioneSalvata';
import { rosaCompleta, regole } from './helpers';

const nessunInfortunio = () => false;

describe('formazioneInTesto', () => {
  it('elenca giornata, modulo, ruoli e panchina', () => {
    const { best } = optimizeFormation(rosaCompleta(), { ...regole, panchinari: 7 });
    const testo = formazioneInTesto(best, 16);
    const righe = testo.split('\n');
    expect(righe[0]).toBe(`Giornata 16 – ${best.modulo}`);
    expect(righe.slice(1, 5).map(r => r.slice(0, 2))).toEqual(['P:', 'D:', 'C:', 'A:']);
    expect(righe[5]).toMatch(/^Panchina: 1\. /);
  });
});

describe('avvisi sulla formazione salvata', () => {
  it('nessun avviso se non cambia niente', () => {
    const rosa = rosaCompleta();
    const { best } = optimizeFormation(rosa, regole);
    const salvata = creaFormazioneSalvata(best, 16, nessunInfortunio);
    expect(cambiamentiDallaFormazioneSalvata(salvata, rosa, nessunInfortunio)).toEqual([]);
  });

  it('avvisa se un titolare perde titolarità', () => {
    const rosa = rosaCompleta();
    const { best } = optimizeFormation(rosa, regole);
    const salvata = creaFormazioneSalvata(best, 16, nessunInfortunio);
    const titolare = best.slots[0].player;
    const aggiornata = rosa.map(p => (p.id === titolare.id ? { ...p, titolarita: 40 } : p));
    const avvisi = cambiamentiDallaFormazioneSalvata(salvata, aggiornata, nessunInfortunio);
    expect(avvisi).toHaveLength(1);
    expect(avvisi[0]).toContain('dal 90% al 40%');
  });

  it('ignora piccole variazioni di titolarità', () => {
    const rosa = rosaCompleta();
    const { best } = optimizeFormation(rosa, regole);
    const salvata = creaFormazioneSalvata(best, 16, nessunInfortunio);
    const aggiornata = rosa.map(p => ({ ...p, titolarita: 80 }));
    expect(cambiamentiDallaFormazioneSalvata(salvata, aggiornata, nessunInfortunio)).toEqual([]);
  });

  it('avvisa per un nuovo infortunio', () => {
    const rosa = rosaCompleta();
    const { best } = optimizeFormation(rosa, regole);
    const salvata = creaFormazioneSalvata(best, 16, nessunInfortunio);
    const infortunato = best.slots[3].player.id;
    const avvisi = cambiamentiDallaFormazioneSalvata(salvata, rosa, p => p.id === infortunato);
    expect(avvisi).toEqual([expect.stringContaining('infortunato')]);
  });
});

describe('nomeBreve', () => {
  it('unisce nome e iniziale come nel listone', async () => {
    const { nomeBreve } = await import('../formazioneSalvata');
    const { giocatore } = await import('./helpers');
    expect(nomeBreve(giocatore('A', 7, { name: 'Paz', surname: 'N.' }))).toBe('Paz N.');
    expect(nomeBreve(giocatore('A', 7, { name: '', surname: 'Krstovic' }))).toBe('Krstovic');
  });
});
