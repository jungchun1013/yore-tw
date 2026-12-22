/** The window sets the colours for the whole room. Keep the darkest inks for cats. */
export const shop = {
  ivory: '#FFF1DC', cream: '#FFFAE9', custard: '#FFE4B6',
  coral: '#ED9D9A', berry: '#D28583', rose: '#FFD0BD',
  sage: '#A7C9AD', teal: '#78ADA5', sky: '#BFE1E2', lake: '#81B4C8',
  wheat: '#E8B58E', maple: '#B48069', cocoa: '#926459', honey: '#F5B568',

  // Directional colour ramps: window light, material, reflected colour, contact.
  biscuit: '#F9D89E', biscuitEdge: '#D69670', woodShade: '#A66A61',
  oat: '#F2E7D4', oatSide: '#D4BBA4', oatShade: '#A88783',
  tea: '#A47F6D', teaStitch: '#C39F85', teaEdge: '#815D58',
  clayLight: '#EA9A78', clay: '#C76656', clayShade: '#9D4D4B', clayEdge: '#88444A',
  tile: '#B65A4D', tileSun: '#D77A61',
  fabricLight: '#FFE1CD', fabric: '#F2B6B7', fabricShade: '#D58B99', fabricEdge: '#B06A7B',
  porcelain: '#FFF4DF', mistLight: '#E6E5E9', mist: '#B4BCC5', mistShade: '#868497', mistEdge: '#686E86',
  leafLight: '#E4E8BD', leaf: '#B4C6A1', leafShade: '#82947B', leafEdge: '#5E786F',
  brass: '#CB925D', coffee: '#795455', hearth: '#AF6454', fire: '#F09855',
  // Enamel is quieter than the pastries it surrounds.
  enamelLight: '#FFF3D5', enamel: '#EDDBBD', enamelShade: '#C79F8A', enamelEdge: '#906A66',
  steelLight: '#DBE4E6', steel: '#95B5BC', steelShade: '#688598', steelEdge: '#505B76',
} as const;

/** Phaser Graphics uses numeric colours, Canvas2D takes the CSS strings above. */
export const room = Object.fromEntries(
  Object.entries(shop).map(([name, value]) => [name, parseInt(value.slice(1), 16)]),
) as Record<keyof typeof shop, number>;
