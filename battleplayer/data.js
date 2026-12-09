// made by CLOP tools/battleplayer/export.py
var LAYOUT_DEFAULTS = {
 "layouts": {
  "small":  {"figs": 5, "slots": [[47, 131], [102, 140], [35, 104], [90, 110], [70, 88]]},
  "armour": {"figs": 5, "slots": [[44, 148], [90, 146], [28, 122], [70, 124], [96, 104]]},
  "ships":  {"figs": 1, "slots": [[60, 161], [92, 140], [40, 130]]},
  "flyers": {"figs": 3, "slots": [[46, 134], [80, 114], [40, 96], [74, 80], [100, 70]], "hover": true}
 },
 "shadowY": 146,
 "hpbar": {"left": [4, 4], "right": [168, 4], "digit": [4, 2], "seg": {"x0": 16, "y0": 3, "w": 4, "h": 6, "gap": 1, "count": 10}},
 "units": {"tanks": {"enter": {"dx": 64, "dy": 0, "ms": 700, "ease": true, "rock": 1}}, "cavalry": {"enter": {"dx": 64, "dy": 0, "ms": 600, "ease": true, "rock": 1}}},
 "oneSprite": "tanks"
};
var PLAYER = {
"equip": {
"cavalry": {
"armors": [
"Scrounged Armor",
"Barding",
"Bigdog",
"Nope"
],
"weapons": [
"Scrounged Weapons",
"PRC-E6",
"PRC-E7",
"PRC-E8",
"ACFU",
"ATFU",
"APFU",
"AUFU"
]
},
"tanks": {
"armors": [
"Scrounged Armor",
"Trundle",
"Shepherd",
"Ohno",
"Titan"
],
"weapons": [
"Scrounged Weapons",
"K9P",
"ELBO-GRS",
"Chem-Light Battery"
]
},
"pegasi": {
"armors": [
"Scrounged Armor",
"Cooler",
"Wonder",
"Griffin",
"Dragon"
],
"weapons": [
"Scrounged Weapons",
"Prop Wash",
"Steam Bucket",
"Canopy Lights"
]
},
"unicorns": {
"armors": [
"Scrounged Armor",
"Hornshield",
"Librarian",
"Shining",
"D2A"
],
"weapons": [
"Scrounged Weapons",
"Long Stand",
"Long Weight",
"Grid Squares"
]
},
"naval": {
"armors": [
"Scrounged Armor",
"C-PON3",
"Esohes",
"Shubidu"
],
"weapons": [
"Scrounged Weapons",
"Shoreline",
"Water Hammer",
"Waterline Eraser"
]
},
"alicorns": {
"armors": [
"Scrounged Armor"
],
"weapons": [
"Scrounged Weapons"
]
}
},
"ids": {
"armor": {
"Scrounged Armor": 0,
"Barding": 1,
"Bigdog": 2,
"Nope": 3,
"Trundle": 4,
"Shepherd": 5,
"Ohno": 6,
"Titan": 7,
"Cooler": 8,
"Wonder": 9,
"Griffin": 10,
"Dragon": 11,
"Hornshield": 12,
"Librarian": 13,
"Shining": 14,
"D2A": 15,
"C-PON3": 16,
"Esohes": 17,
"Shubidu": 18
},
"weapon": {
"Scrounged Weapons": 0,
"PRC-E6": 1,
"PRC-E7": 2,
"PRC-E8": 3,
"ACFU": 4,
"ATFU": 5,
"APFU": 6,
"AUFU": 7,
"K9P": 8,
"ELBO-GRS": 9,
"Chem-Light Battery": 10,
"Prop Wash": 11,
"Steam Bucket": 12,
"Canopy Lights": 13,
"Long Stand": 14,
"Long Weight": 15,
"Grid Squares": 16,
"Shoreline": 17,
"Water Hammer": 18,
"Waterline Eraser": 19
}
},
"scenes": [
"2_City",
"2_City_B",
"2_Forest",
"2_Plains",
"2_Plains_B",
"2_Roads",
"Airport",
"Base",
"Capital_City",
"Capital_City_B",
"City",
"City_B",
"Coast",
"Coast_B",
"Docks",
"Forest",
"Full_Sky",
"Full_Water",
"Mountains",
"Plains",
"Plains_Outside_City",
"River",
"Roads",
"Roads_Outside_City",
"digits",
"frame",
"hpbar",
"hpempty",
"hpfill",
"shadow"
],
"soundDirs": {
"arty/": [
"Artillery_Explosion_011_Rev1.ogg",
"Artillery_Explosion_021_Rev1.ogg",
"Artillery_Explosion_031_Rev1.ogg"
],
"bulletmeat/": [
"A_Bullet_Impact_Player01.ogg",
"A_Bullet_Impact_Player03.ogg",
"A_Bullet_Impact_Player04.ogg",
"A_Bullet_Impact_Player05.ogg",
"A_Bullet_Impact_Player06.ogg",
"A_Bullet_Impact_Player08.ogg"
],
"mortar/": [
"Mortar_Type89_Explosion_Close_01.ogg",
"Mortar_Type89_Explosion_Close_02.ogg",
"Mortar_Type89_Explosion_Close_03.ogg"
],
"tankpensounds/": [
"Tank_AP_DeflectArmor.ogg",
"Tank_AP_ImpactDirt.ogg",
"Tank_AP_PenetrateArmor.ogg"
],
"vehiclexplode/": [
"explosion1.ogg",
"explosion2.wav"
],
"whizz/": [
"Bullet_Whiz01.ogg",
"Bullet_Whiz02.ogg",
"Bullet_Whiz03.ogg",
"Bullet_Whiz04.ogg",
"Bullet_Whiz05.ogg",
"Bullet_Whiz06.ogg",
"Bullet_Whiz07.ogg",
"Bullet_Whiz08.ogg",
"Bullet_Whiz09.ogg",
"Bullet_Whiz10.ogg"
]
},
"sounds": [
"Artillery_Explosion_011_Rev1.ogg",
"Artillery_Explosion_021_Rev1.ogg",
"Artillery_Explosion_031_Rev1.ogg",
"Magic_Cast.ogg",
"Tank_HE_Explode.ogg",
"bazooka.wav",
"boom.wav",
"boom2.wav",
"bullet.wav",
"bullet2.ogg",
"bullet3.ogg",
"bullet4.ogg",
"bullet5.ogg",
"bullet6.ogg",
"bullet7.wav",
"bullet8.ogg",
"bullettink.wav",
"canopylights.ogg",
"dragon.wav",
"drive1.wav",
"drive2.wav",
"drive3.wav",
"explosion1.ogg",
"explosion2.wav",
"footstep.wav",
"heli1.wav",
"magicboom.wav",
"navalwater.wav",
"old.wav",
"submarinesubmerge.wav",
"tank1.wav",
"tank2.wav",
"tank3.wav",
"tank4.ogg",
"vehiclexplode.ogg",
"weapon_fireball.ogg",
"wingsloop.ogg",
"wingsloop1.ogg",
"wonderweapon.ogg"
]
};
