import { describe, expect, it } from 'vitest';
import { changementsPourTelephone, compterModifications, dater, decrireModifications, libellerEnvoi, messageDEnvoi, validerPourEnvoi } from './envoi';
import { ecrireFichier, validerFichier } from './fichier';
import type { FichierMots, Mot } from './types';

const mot = (id: string, nom: string, sources: string[] = ['Source 1']): Mot => ({ id, mot: nom, tri: nom.toLowerCase(), genre: 'nom', definition: `Définition de ${nom}`, sources, note: '', util: '', aCompleter: false });
const a = mot('aaaaaa', 'Alpha', ['Auteur: Titre (1)', 'Autre: Livre (2)']);
const b = mot('bbbbbb', 'Bravo');
const c = mot('cccccc', 'Charlie');
const liste = (mots: Mot[]): FichierMots => ({ format: 1, publie: '2026-11-24T10:00:00Z', mots });

describe('compterModifications', () => {
  it('ne compte rien quand seul l’ordre change', () => {
    expect(compterModifications([a, b], [b, a])).toEqual({ ajoutes: 0, modifies: 0, supprimes: 0, total: 0 });
  });
  it('compte ajouts et modifications', () => {
    expect(compterModifications([a, b], [{ ...a, note: '8' }, b, c])).toEqual({ ajoutes: 1, modifies: 1, supprimes: 0, total: 2 });
  });
  it('compte les suppressions', () => {
    expect(compterModifications([a, b], [a]).supprimes).toBe(1);
  });
  it('l’ordre des sources compte', () => {
    expect(compterModifications([a], [{ ...a, sources: [...a.sources].reverse() }]).modifies).toBe(1);
  });
  it('« à compléter » compte', () => {
    expect(compterModifications([a], [{ ...a, aCompleter: !a.aCompleter }]).modifies).toBe(1);
  });
  it('un mot remis comme avant ne compte pas', () => {
    expect(compterModifications([a], [{ ...{ ...a, genre: 'x' }, genre: a.genre }]).total).toBe(0);
  });
});

describe('changementsPourTelephone', () => {
  const brouillon = { ...c, definition: '', aCompleter: true };
  it('un mot à compléter ajouté ne change rien sur le téléphone', () => {
    expect(changementsPourTelephone([a], [a, brouillon])).toBe(0);
  });
  it('un mot complet ajouté compte', () => {
    expect(changementsPourTelephone([a], [a, c])).toBe(1);
  });
  it('une note ou un « Util. » modifiés ne comptent pas', () => {
    expect(changementsPourTelephone([a, b], [{ ...a, note: '8' }, { ...b, util: 'LL' }])).toBe(0);
  });
  it('un mot à compléter retouché ou supprimé ne compte pas', () => {
    expect(changementsPourTelephone([a, brouillon], [a, { ...brouillon, definition: '(à voir)' }])).toBe(0);
    expect(changementsPourTelephone([a, brouillon], [a])).toBe(0);
  });
  it('ce que montre un mot complet compte : mot, tri, genre, définition, sources', () => {
    for (const change of [{ mot: 'Alfa' }, { tri: 'alfa' }, { genre: 'adj.' }, { definition: 'Autre.' }, { sources: ['Autre: Livre (2)'] }]) {
      expect(changementsPourTelephone([a], [{ ...a, ...change }])).toBe(1);
    }
  });
  it('un mot qui devient complet, ou cesse de l’être, compte', () => {
    expect(changementsPourTelephone([{ ...a, aCompleter: true }], [a])).toBe(1);
    expect(changementsPourTelephone([a], [{ ...a, aCompleter: true }])).toBe(1);
  });
  it('un mot complet supprimé compte', () => {
    expect(changementsPourTelephone([a, b], [a])).toBe(1);
  });
  it('compte chaque mot une fois, sans dépendre de l’ordre', () => {
    expect(changementsPourTelephone([a, b], [c, { ...b, definition: 'Autre.' }, brouillon])).toBe(3);
  });
});

describe('libellerEnvoi', () => {
  it('rien en attente', () => {
    expect(libellerEnvoi({ ajoutes: 0, modifies: 0, supprimes: 0, total: 0 }, 0)).toEqual({
      texte: 'Tout est envoyé',
      detail: '',
      bouton: 'Envoyer au téléphone',
    });
  });
  it('rien ne change sur le téléphone : il s’agit de sauvegarder', () => {
    expect(libellerEnvoi({ ajoutes: 2, modifies: 0, supprimes: 0, total: 2 }, 0)).toEqual({
      texte: 'modifications pas encore sauvegardées en ligne',
      detail: '2 mots ajoutés · rien ne change sur le téléphone',
      bouton: 'Sauvegarder en ligne',
    });
    expect(libellerEnvoi({ ajoutes: 1, modifies: 0, supprimes: 0, total: 1 }, 0).texte).toBe('modification pas encore sauvegardée en ligne');
  });
  it('tout concerne le téléphone', () => {
    expect(libellerEnvoi({ ajoutes: 1, modifies: 3, supprimes: 0, total: 4 }, 4)).toEqual({
      texte: 'modifications pas encore envoyées',
      detail: '3 mots modifiés, 1 ajouté',
      bouton: 'Envoyer au téléphone',
    });
    expect(libellerEnvoi({ ajoutes: 0, modifies: 1, supprimes: 0, total: 1 }, 1).texte).toBe('modification pas encore envoyée');
  });
  it('une partie seulement concerne le téléphone', () => {
    expect(libellerEnvoi({ ajoutes: 2, modifies: 3, supprimes: 0, total: 5 }, 3).detail).toBe('3 mots modifiés, 2 ajoutés · 2 sans effet sur le téléphone');
    expect(libellerEnvoi({ ajoutes: 1, modifies: 1, supprimes: 0, total: 2 }, 1).detail).toBe('1 mot modifié, 1 ajouté · 1 sans effet sur le téléphone');
  });
});

describe('messages', () => {
  const le24 = new Date(2026, 10, 24, 15, 30);
  it('décrit et date', () => {
    expect(messageDEnvoi({ ajoutes: 1, modifies: 3, supprimes: 0, total: 4 }, le24)).toBe('Liste du 24 novembre 2026 : 3 mots modifiés, 1 ajouté');
    expect(messageDEnvoi({ ajoutes: 0, modifies: 1, supprimes: 2, total: 3 }, le24)).toBe('Liste du 24 novembre 2026 : 1 mot modifié, 2 supprimés');
    expect(messageDEnvoi({ ajoutes: 0, modifies: 0, supprimes: 0, total: 0 }, le24)).toBe('Liste du 24 novembre 2026');
  });
  it('décrit au pluriel', () => {
    expect(decrireModifications({ ajoutes: 2, modifies: 0, supprimes: 0, total: 2 })).toBe('2 mots ajoutés');
    expect(decrireModifications({ ajoutes: 0, modifies: 0, supprimes: 0, total: 0 })).toBe('');
  });
});

describe('validerPourEnvoi', () => {
  it('signale les problèmes', () => {
    expect(validerPourEnvoi({ format: 1, publie: '', mots: [] })).toEqual(['La liste est vide.']);
    expect(validerPourEnvoi(liste([a, { ...b, id: a.id }]))).toEqual([`Deux mots portent le même identifiant (${a.id}).`]);
    expect(validerPourEnvoi(liste([{ ...a, id: '' }]))).toEqual(["Un mot n'a pas d'identifiant."]);
    expect(validerPourEnvoi(liste([{ ...a, mot: '  ' }]))).toEqual([`Un mot n'a pas de nom (identifiant ${a.id}).`]);
  });
  it('laisse partir une liste correcte', () => {
    expect(validerPourEnvoi(liste([a, b]))).toEqual([]);
  });
});

describe('dater', () => {
  it('met la date ISO sans millisecondes, sans muter', () => {
    const f = liste([a]);
    expect(dater(f, new Date('2026-11-24T14:53:21.789Z')).publie).toBe('2026-11-24T14:53:21Z');
    expect(f.publie).toBe('2026-11-24T10:00:00Z');
  });
});

it('le texte collé du CNRTL revient identique', () => {
  const colle = 'A.\u00a0−\u202fPasser\tson temps « à rêvasser » ; l’apostrophe, "guillemets", C:\\chemin\u2028suite 😀  \n\n';
  expect(colle).toContain('\\');
  const relu = validerFichier(JSON.parse(ecrireFichier(liste([{ ...a, definition: colle, sources: [' Auteur: Titre (1) '], note: ' 8 ' }]))));
  expect(relu?.mots[0]).toEqual({ ...a, definition: colle, sources: [' Auteur: Titre (1) '], note: ' 8 ' });
});
