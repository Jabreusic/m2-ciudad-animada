// Dimensions at scale 1, measured from the floor to the highest point.
export const home={
 fridge:['Nevera de dos puertas','#99cfbe',3.24,1.65,'door'],
 stove:['Estufa con horno','#bbc5ca',1.86,1.85,'both'],
 washer:['Lavadora frontal','#d8e5ed',1.76,1.56,'both'],
 microwave:['Microondas','#cb483b',.78,1.45,'both'],
 fan:['Abanico de pedestal','#328d94',2.52,1.4,'power'],
 tv:['Televisor de mesa','#24344b',1.59,2.35,'power'],
 waterDispenser:['Bebedero con botellón','#f6ebce',2.63,1,'power'],
 blender:['Licuadora','#e96547',1.19,.57,'power'],
 riceCooker:['Arrocera','#f5e5cc',.73,.96,'both'],
 coffeeMaker:['Cafetera eléctrica','#227779',1.08,.74,'power'],
 pot:['Caldero con tapa','#9babb8',.67,1.04,'door'],
 dishRack:['Escurridor de platos','#338b91',.61,1.2],
 fruitBowl:['Frutero tropical','#df7544',.55,1.03],
 gasTank:['Tanque de gas','#eda33b',1.48,.82]
};
export const isHome=type=>Object.hasOwn(home,type);
export const hasDoor=type=>isHome(type)&&['both','door'].includes(home[type][4]);
export const hasPower=type=>isHome(type)&&['both','power'].includes(home[type][4]);
