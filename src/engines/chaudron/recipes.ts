export const base = ['farine', 'oeuf', 'lait', 'tomate', 'fromage', 'pomme', 'chocolat', 'eau'];
export const unlocks = [
    { at: 5, item: 'glacon' }, { at: 11, item: 'fraise' },
    { at: 18, item: 'carotte' }, { at: 25, item: 'banane' },
];

export interface Recipe { a: string; b: string; dish: string; funny: boolean }
const names = new Map<string, { fr: string; en: string }>();
function name(id: string, en: string, fr = id.replaceAll('-', ' ')): void {
    names.set(id, { fr, en });
}
export const nameOf = (id: string, locale: 'fr' | 'en'): string => names.get(id)?.[locale] ?? '';

name('farine', 'flour');
name('oeuf', 'egg', 'œuf');
name('lait', 'milk');
name('tomate', 'tomato');
name('fromage', 'cheese');
name('pomme', 'apple');
name('chocolat', 'chocolate');
name('eau', 'water');
name('glacon', 'ice cube', 'glaçon');
name('fraise', 'strawberry');
name('carotte', 'carrot');
name('banane', 'banana');

function recipe(a: string, b: string, dish: string, en: string, fr?: string, funny = false): Recipe {
    name(dish, en, fr);
    return { a, b, dish, funny };
}
export const recipes = [
    recipe('farine', 'eau', 'pate', 'dough', 'pâte'),
    recipe('farine', 'oeuf', 'nouilles', 'noodles'),
    recipe('farine', 'lait', 'crepe', 'pancake', 'crêpe'),
    recipe('farine', 'chocolat', 'cookie', 'cookie'),
    recipe('farine', 'fromage', 'petits-choux-au-fromage', 'cheese puffs'),
    recipe('oeuf', 'eau', 'oeuf-a-la-coque', 'soft-boiled egg', 'œuf à la coque'),
    recipe('oeuf', 'fromage', 'omelette', 'omelette'),
    recipe('oeuf', 'lait', 'flan', 'caramel custard'),
    recipe('oeuf', 'chocolat', 'mousse-au-chocolat', 'chocolate mousse'),
    recipe('lait', 'chocolat', 'chocolat-chaud', 'hot chocolate'),
    recipe('lait', 'fromage', 'fondue', 'cheese fondue'),
    recipe('tomate', 'tomate', 'sauce-tomate', 'tomato sauce'),
    recipe('tomate', 'eau', 'soupe', 'soup'),
    recipe('tomate', 'fromage', 'salade-de-tomates', 'tomato salad'),
    recipe('tomate', 'chocolat', 'tomate-en-chocolat', 'chocolate tomato', 'tomate en chocolat', true),
    recipe('pomme', 'eau', 'compote', 'apple sauce'),
    recipe('pomme', 'chocolat', 'pomme-au-chocolat', 'chocolate apple'),
    recipe('pate', 'pate', 'pain', 'bread'),
    recipe('pate', 'sauce-tomate', 'pizza', 'pizza'),
    recipe('pate', 'pomme', 'tarte-aux-pommes', 'apple tart'),
    recipe('pate', 'chocolat', 'pain-au-chocolat', 'chocolate pastry'),
    recipe('nouilles', 'sauce-tomate', 'spaghettis', 'spaghetti'),
    recipe('nouilles', 'fromage', 'gratin', 'pasta bake'),
    recipe('nouilles', 'soupe', 'soupe-aux-nouilles', 'noodle soup'),
    recipe('nouilles', 'chocolat', 'nouilles-au-chocolat', 'chocolate noodles', 'nouilles au chocolat', true),
    recipe('pain', 'fromage', 'croque-monsieur', 'toasted cheese sandwich', 'croque-monsieur'),
    recipe('pain', 'oeuf', 'pain-perdu', 'French toast'),
    recipe('crepe', 'chocolat', 'crepe-au-chocolat', 'chocolate pancake', 'crêpe au chocolat'),
    recipe('glacon', 'lait', 'glace', 'ice cream'),
    recipe('glacon', 'pomme', 'sorbet', 'apple sorbet'),
    recipe('glacon', 'fromage', 'glace-au-fromage', 'cheese ice cream', 'glace au fromage', true),
    recipe('glace', 'chocolat', 'glace-au-chocolat', 'chocolate ice cream'),
    recipe('fraise', 'pate', 'tarte-aux-fraises', 'strawberry tart'),
    recipe('fraise', 'lait', 'lait-a-la-fraise', 'strawberry milk', 'lait à la fraise'),
    recipe('fraise', 'glace', 'glace-a-la-fraise', 'strawberry ice cream', 'glace à la fraise'),
    recipe('fraise', 'crepe', 'crepe-aux-fraises', 'strawberry pancake', 'crêpe aux fraises'),
    recipe('carotte', 'carotte', 'carottes-rapees', 'grated carrots', 'carottes râpées'),
    recipe('carotte', 'farine', 'gateau-aux-carottes', 'carrot cake', 'gâteau aux carottes'),
    recipe('carotte', 'glacon', 'bonhomme-de-neige', 'snowman', 'bonhomme de neige', true),
    recipe('carotte', 'soupe', 'soupe-de-legumes', 'vegetable soup', 'soupe de légumes'),
    recipe('banane', 'glace', 'banane-split', 'banana split'),
    recipe('banane', 'fraise', 'salade-de-fruits', 'fruit salad'),
    recipe('banane', 'chocolat', 'banane-au-chocolat', 'chocolate banana'),
    recipe('banane', 'sauce-tomate', 'banane-au-ketchup', 'banana with ketchup', 'banane au ketchup', true),
];
export const dishes = recipes.map(r => r.dish);
