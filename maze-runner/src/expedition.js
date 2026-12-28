// Cada posición sustituye a un habitante del sector. No se crean patrullas encima del jugador.
export const routes = {
  'r02.s01':['esqueleto-asta','oyente'],
  'r02.s02':['licantropo','bosque'],
  'r02.s03':['minotauro','esqueleto-asta'],
  'r02.s04':['demonio-guardia','esqueleto-pesado'],
  'r02.s05':['esqueleto-asta','minotauro'],
  'r02.s06':['minotauro-martillo','espectro'],
  'r02.s07':['esqueleto-pesado','demonio-guardia'],
  'r02.s08':['abismo','oyente'],
  'r02.s09':['abismo','espectro'],
  'r02.s10':['campana','esqueleto-asta'],
  'r02.s11':['licantropo-guerrero','licantropo'],
  'r02.s12':['corona-nocturna','espectro','oyente'],
  'r03.s01':['minotauro','esqueleto-asta'],
  'r03.s02':['golem','minotauro-martillo'],
  'r03.s04':['demonio-alado','demonio-guardia'],
  'r03.s05':['espectro','corona-nocturna'],
  'r03.s06':['bosque','licantropo-guerrero'],
  'r04.s01':['oyente','bosque','abismo']
};
// nombre, comportamiento de combate
export const forms = {
  'esqueleto-asta':['Lancero del Osario','comun'], 'esqueleto-pesado':['Centinela de hierro','bruto'],
  oyente:['El Oyente','acechador'], licantropo:['Licántropo','acechador'], bosque:['Guardián del bosque','bruto'],
  minotauro:['Minotauro errante','comun'], 'minotauro-martillo':['Martillo del Laberinto','bruto'],
  'demonio-guardia':['Guardia del umbral','bruto'], 'demonio-alado':['Demonio alado','escupidor'],
  espectro:['Espectro','acechador'], abismo:['Abismo','escupidor'], campana:['El Campanero','comun'],
  'licantropo-guerrero':['Licántropo guerrero','comun'], 'corona-nocturna':['Corona nocturna','escupidor'],
  golem:['Coloso del Obelisco','bruto']
};
export function populate(game) {
  const count = new Map();
  for (const g of game.grievers) {
    if (!g.sid || g.spec || g.bossId || g.verdugo || g.guards || g.elite) continue;
    const i = count.get(g.sid) || 0;
    if (!g.guardian) count.set(g.sid,i+1);
    const id = g.guardian ? 'golem' : routes[g.sid]?.[i];
    if (!id || g.form) continue;
    const [name,variant] = forms[id];
    g.form = id; g.gName = name;
    if (!i && !g.guardian && watches[g.sid]) {
      g.watch=true; g.gName=watches[g.sid][0]; g.dayActive=true;
    }
    // Las partidas guardadas pueden tener un ataque en curso. El perfil cambia al despertar.
    if (g.parked) g.variant = variant;
    if (!i && !g.guardian && g.sid !== 'r02.s12' && id !== 'espectro') g.dayActive = true;
  }
}

// El primer habitante de estos sectores defiende su ruta una sola vez por partida.
export const watches = {
  'r02.s06':['Martillo de la Torre','hacha_gemela'],
  'r02.s08':['Abismo del Jardín','lanza_ornada'],
  'r02.s11':['Fauces de los Arcos','arco_marfil'],
  'r02.s12':['Reina de las Criptas','arco_oscuro'],
  'r03.s04':['Vigía de las Murallas','escudo_punta'],
  'r04.s01':['El Oyente del Fondo','baston_vigia']
};
export function firstTrophy(g) {
  return g.verdugo?'espada_marfil':g.guardian && g.form==='golem'?'escudo_facetado':g.watch?watches[g.sid]?.[1]:null;
}
export function attachExecutioner(game,Griever,scale) {
  const v=game.verdugo;
  if(!v || game.coop?.active) return;
  let unit=game.grievers.find(g=>g.verdugo);
  if(!unit) {
    unit=new Griever(v.x,v.y,v.floor,game.grievers.length);
    Object.assign(unit,{verdugo:true,variant:'bruto',danger:5,sid:v.sid,cid:v.sid+'.verdugo',gName:'El Verdugo del Paso',
      home:{x:v.x,y:v.y},dayActive:true,dormant:false});
    scale(game,unit);
    unit.maxHp=unit.hp=Math.round(unit.maxHp*2.7);
    unit.xpVal*=3;
    game.grievers.push(unit);
  }
  v.unit=unit; v.x=unit.x; v.y=unit.y;
  if(game.wx.state.kills[unit.cid]!=null){unit.dead=true;unit.hp=0;unit.deadT=3;}
}
