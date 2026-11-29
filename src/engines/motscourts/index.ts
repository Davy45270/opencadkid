// Words drawn by Davy45270 for the word games, shared by the crossword and the word search: id (= picture
// `motscourts-<id>.webp` in src/games/motscourts/), French, English. Pure data: no window, no document.

/** The short words of their own sheet, first drawn for the first level. */
export const shortWords: readonly (readonly [string, string, string])[] = [
    ['lit', 'LIT', 'BED'], ['bus', 'BUS', 'BUS'], ['nid', 'NID', 'NEST'], ['roi', 'ROI', 'KING'],
    ['ours', 'OURS', 'BEAR'], ['lune', 'LUNE', 'MOON'], ['lion', 'LION', 'LION'], ['velo', 'VÉLO', 'BIKE'],
    ['bol', 'BOL', 'BOWL'], ['ane', 'ÂNE', 'DONKEY'], ['cle', 'CLÉ', 'KEY'], ['oie', 'OIE', 'GOOSE'],
    ['rat', 'RAT', 'RAT'], ['loup', 'LOUP', 'WOLF'], ['sac', 'SAC', 'BAG'], ['pied', 'PIED', 'FOOT'],
];

/** The words of the atlas (fifth style of six), eight themes of sixteen, those the games did not have yet. */
export const atlasWords: readonly (readonly [string, string, string])[] = [
    ['coq', 'COQ', 'ROOSTER'], ['poule', 'POULE', 'HEN'], ['vache', 'VACHE', 'COW'], ['cochon', 'COCHON', 'PIG'],
    ['poire', 'POIRE', 'PEAR'], ['kiwi', 'KIWI', 'KIWI'], ['miel', 'MIEL', 'HONEY'], ['table', 'TABLE', 'TABLE'],
    ['chaise', 'CHAISE', 'CHAIR'], ['tapis', 'TAPIS', 'RUG'], ['lampe', 'LAMPE', 'LAMP'], ['rose', 'ROSE', 'ROSE'],
    ['herbe', 'HERBE', 'GRASS'], ['lapin', 'LAPIN', 'RABBIT'], ['canard', 'CANARD', 'DUCK'],
    ['mouton', 'MOUTON', 'SHEEP'], ['chevre', 'CHÈVRE', 'GOAT'], ['pain', 'PAIN', 'BREAD'], ['riz', 'RIZ', 'RICE'],
    ['oeuf', 'ŒUF', 'EGG'], ['lait', 'LAIT', 'MILK'], ['porte', 'PORTE', 'DOOR'], ['mur', 'MUR', 'WALL'],
    ['four', 'FOUR', 'OVEN'], ['vase', 'VASE', 'VASE'], ['pluie', 'PLUIE', 'RAIN'], ['soleil', 'SOLEIL', 'SUN'],
    ['nuage', 'NUAGE', 'CLOUD'], ['zebre', 'ZÈBRE', 'ZEBRA'], ['tigre', 'TIGRE', 'TIGER'],
    ['singe', 'SINGE', 'MONKEY'], ['panda', 'PANDA', 'PANDA'], ['tarte', 'TARTE', 'PIE'], ['pizza', 'PIZZA', 'PIZZA'],
    ['frites', 'FRITES', 'FRIES'], ['pasteque', 'PASTÈQUE', 'WATERMELON'], ['tasse', 'TASSE', 'CUP'],
    ['verre', 'VERRE', 'GLASS'], ['douche', 'DOUCHE', 'SHOWER'], ['savon', 'SAVON', 'SOAP'], ['mer', 'MER', 'SEA'],
    ['lac', 'LAC', 'LAKE'], ['feu', 'FEU', 'FIRE'], ['ile', 'ÎLE', 'ISLAND'], ['lionne', 'LIONNE', 'LIONESS'],
    ['cerf', 'CERF', 'DEER'], ['lama', 'LAMA', 'LLAMA'], ['bison', 'BISON', 'BISON'],
    ['fraise', 'FRAISE', 'STRAWBERRY'], ['citron', 'CITRON', 'LEMON'], ['banane', 'BANANE', 'BANANA'],
    ['gateau', 'GÂTEAU', 'CAKE'], ['balai', 'BALAI', 'BROOM'], ['canape', 'CANAPÉ', 'SOFA'],
    ['reveil', 'RÉVEIL', 'CLOCK'], ['radio', 'RADIO', 'RADIO'], ['rocher', 'ROCHER', 'ROCK'],
    ['sable', 'SABLE', 'SAND'], ['montagne', 'MONTAGNE', 'MOUNTAIN'], ['voiture', 'VOITURE', 'CAR'],
    ['taxi', 'TAXI', 'TAXI'], ['moto', 'MOTO', 'MOTORBIKE'], ['train', 'TRAIN', 'TRAIN'], ['de', 'DÉ', 'DICE'],
    ['bille', 'BILLE', 'MARBLE'], ['cube', 'CUBE', 'CUBE'], ['robot', 'ROBOT', 'ROBOT'], ['robe', 'ROBE', 'DRESS'],
    ['jupe', 'JUPE', 'SKIRT'], ['pull', 'PULL', 'JUMPER'], ['gants', 'GANTS', 'GLOVES'], ['nez', 'NEZ', 'NOSE'],
    ['oeil', 'ŒIL', 'EYE'], ['main', 'MAIN', 'HAND'], ['bras', 'BRAS', 'ARM'], ['camion', 'CAMION', 'TRUCK'],
    ['puzzle', 'PUZZLE', 'PUZZLE'], ['baudruche', 'BAUDRUCHE', 'BALLOON'], ['poupee', 'POUPÉE', 'DOLL'],
    ['bottes', 'BOTTES', 'BOOTS'], ['manteau', 'MANTEAU', 'COAT'], ['short', 'SHORT', 'SHORTS'],
    ['jean', 'JEAN', 'JEANS'], ['dos', 'DOS', 'BACK'], ['cou', 'COU', 'NECK'], ['tete', 'TÊTE', 'HEAD'],
    ['dent', 'DENT', 'TOOTH'], ['metro', 'MÉTRO', 'SUBWAY'], ['tram', 'TRAM', 'TRAM'], ['canoe', 'CANOË', 'CANOE'],
    ['kart', 'KART', 'KART'], ['corde', 'CORDE', 'ROPE'], ['brique', 'BRIQUE', 'BRICK'],
    ['domino', 'DOMINO', 'DOMINO'], ['toupie', 'TOUPIE', 'TOP'], ['bonnet', 'BONNET', 'BEANIE'],
    ['cape', 'CAPE', 'CAPE'], ['culotte', 'CULOTTE', 'PANTS'], ['moufles', 'MOUFLES', 'MITTENS'],
    ['joue', 'JOUE', 'CHEEK'], ['genou', 'GENOU', 'KNEE'], ['doigt', 'DOIGT', 'FINGER'], ['auto', 'AUTO', 'AUTO'],
    ['quad', 'QUAD', 'QUAD'], ['tracteur', 'TRACTEUR', 'TRACTOR'], ['scooter', 'SCOOTER', 'SCOOTER'],
    ['yoyo', 'YOYO', 'YOYO'], ['masque', 'MASQUE', 'MASK'], ['piano', 'PIANO', 'PIANO'],
    ['tambour', 'TAMBOUR', 'DRUM'], ['beret', 'BÉRET', 'BERET'], ['pyjama', 'PYJAMA', 'PYJAMAS'],
    ['echarpe', 'ÉCHARPE', 'SCARF'], ['bouche', 'BOUCHE', 'MOUTH'], ['langue', 'LANGUE', 'TONGUE'],
    ['oreille', 'OREILLE', 'EAR'], ['ventre', 'VENTRE', 'BELLY'],
];

export const pictureWords = [...shortWords, ...atlasWords];
export const pictureOf = (id: string): string => `motscourts-${id}.webp`;
