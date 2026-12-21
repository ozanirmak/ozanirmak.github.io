import { more } from './cars2.js';
// Araba ayarları. Yeni araba: .glb dosyasını kaynak/ içine koy, buraya bir kayıt ekle, `npm run bake -- id` çalıştır.
// roles: kaynak malzeme adı → sayfadaki malzeme. Yazılmayan malzeme kendi haliyle kalır ('keep').
const CC = 'CC BY 4.0';
const beetle = {};
const put = (role, ...n) => n.forEach((i) => (beetle['Material_' + i] = role));
put('paint', 60, 92); put('chrome', 57, 58, 67, 72, 79, 61); put('lens', 65, 75, 56); put('glass', 66);
put('rubber', 95, 63); put('dark', 62, 68, 71, 97, 64, 69, 85, 86, 90, 93); put('black', 70, 78, 80, 83, 91, 96, 77);
put('interior', 81); put('red', 55); put('amber', 74); put('mirror', 76); put('bulb', 94, 59); put('white', 73, 82, 84, 87, 88); put('lens', 89);

export const groups = { klasik: 'Klasikler', gunluk: 'Gündelik', suv: 'SUV', spor: 'Spor', ekstra: 'Ekstra' };
export const cars = [
  {
    id: 'beetle', group: 'klasik', name: 'Volkswagen Beetle', sub: '1200, 1960’lar', src: 'vw-fusca.glb', length: 4.07, yaw: 90, roles: beetle,
    colors: ['#2f6f9f', '#c9c3ae', '#7f1d1a', '#6f8f7a', '#1c1d1f'], interior: '#b9ab90', flake: 0.35,
    credit: { title: 'volkswagen beetle "The Bug"', by: 'DRIVER-FIRE', url: 'https://sketchfab.com/3d-models/volkswagen-beetle-the-bug-ad6a2f85f9ef4da0a3ac3a022177b3fe', license: CC, note: 'Özgün model: Nieve5677, "Volkswagen Beetle 1200" (CC BY 4.0)' },
  },
  {
    id: '911', group: 'klasik', name: 'Porsche 911', sub: 'İlk kuşak gövde, 1970’lerin başı', src: 'busse/scene.gltf', length: 4.16, yaw: 0,
    roles: { Porsche911: 'atlas', Porsche911_Windows: 'glass' }, maskHue: [80, 170],
    colors: ['#2a5c9a', '#1f4a2a', '#c2410c', '#b9bcbf', '#8c1c13'], flake: 0.8,
    credit: { title: 'Porsche 911', by: 'Philipp Busse', url: 'https://sketchfab.com/3d-models/porsche-911-e5d5f35870344bd4a005ef5599a63313', license: CC },
  },
  {
    id: '300sl', crease: 38, group: 'klasik', name: 'Mercedes-Benz 300 SL', sub: 'Gullwing, 1954–1957', src: 'mercedes-benz-300sl-gullwing.glb', length: 4.52, yaw: -90,
    roles: { details: 'black', '300sl_chassis': 'dark', '300sl_paintjob': 'paint', '300sl_chrome': 'chrome', gird: 'black', '300sl_glass': 'glass', blackness: 'dark', '300sl_seal': 'chrome' },
    flat: true, colors: ['#a9adb1', '#7a1512', '#20314f', '#d8d2c0', '#17181a'], flake: 1,
    credit: { title: 'Mercedes-Benz 300sl Gullwing', by: 'vecarz', url: 'https://sketchfab.com/3d-models/mercedes-benz-300sl-gullwing-wwwvecarzcom-65edd5814c9842bb9c769388d13fa27f', license: CC },
  },
  {
    id: 'fiat850', crease: 38, group: 'klasik', name: 'Fiat 850 Spider', sub: 'Bertone, 1965–1973', src: 'fiat-850-spider.glb', length: 3.82, yaw: 180,
    roles: { Chrome: 'chrome', Rubber: 'rubber', 'Cristal.001': 'glass', Cristal: 'lens', paint: 'paint', 'Chrome.003': 'mirror', 'Material.002': 'chrome', 'Chrome.002': 'bulb', metal: 'dark', 'Material.004': 'red', 'Material.011': 'dark', Exhaust: 'steel', 'Rubber.003': 'rubber', 'matte-black': 'black', 'Cristal.002': 'lens', 'metal.001': 'steel', 'Rubber.001': 'black', 'Material.007': 'steel', Seats: 'leather', tire_side: 'rubber', tire_tread: 'rubber', 'metal.002': 'rim' },
    colors: ['#a3160f', '#d9a514', '#e4e0d4', '#2b5f8f', '#1d4030'], flake: 0.25,
    credit: { title: 'Fiat 850 Spider', by: 'Lucas Soler', url: 'https://sketchfab.com/3d-models/fiat-850-spider-8ea03b3cbb9f439ea82a68ddbeb5f6ae', license: CC },
  },
  {
    id: 't1', crease: 38, group: 'klasik', name: 'Volkswagen T1', sub: 'Transporter panelvan, 1950–1967', src: 'vw-transporter.glb', length: 4.28, yaw: 0,
    roles: { Black: 'black', Clear: 'lens', Headlight_Bulb: 'bulb', Indicator: 'amber', Rear_Lights: 'red', Rubber: 'rubber', Blue_Car_Paint: 'paint', Chrome: 'chrome', Glass: 'glassdark', Grunge_Metal: 'dark', Mirror: 'mirror', White_Car_Paint: 'white', Green_Sticker: 'drop', Orange_Sticker: 'drop', White_Sticker: 'drop', Yellow_Sticker: 'drop' },
    colors: ['#3f7f9f', '#8f2a1c', '#6d8a6a', '#c98a2b', '#8b8f92'], flake: 0.2,
    credit: { title: 'Volkswagen Transporter T1 - Panel Van', by: 'Render at Night', url: 'https://sketchfab.com/3d-models/volkswagen-transporter-t1-panel-van-882d41cabe7644a6b53d6760282bf2eb', license: CC },
  },
  // --- Gündelik: arabam.com, Kasım 2026, en çok ilan verilenler sırasıyla. Uygun modeli bulunamayan iki araba çıkarıldı, sona Carvalyo 2026 listesinden Peugeot 3008 eklendi
  {
    id: 'clio', crease: 38, group: 'gunluk', name: 'Renault Clio', sub: '1. nesil Williams, 1993', src: 'renault-clio.glb', length: 3.71, yaw: 0,
    roles: { Carroserie: 'paint', Plastic_Noir: 'black', Vitres: 'glass', Bassines: 'chrome' }, keep: { Interior: { roughness: 0.85, metalness: 0 } },
    colors: ['#1c3f86', '#e6e6e3', '#a51515', '#26282b', '#7f868c'], flake: 0.6,
    credit: { title: 'Renault Clio Williams', by: 'Mona x Supercars', url: 'https://sketchfab.com/3d-models/renault-clio-williams-1dad7e4438c74f3b8bac1ab72acd78ed', license: CC },
  },
  {
    id: 'megane', crease: 38, group: 'gunluk', name: 'Renault Megane', sub: '2. nesil sedan, 2003–2008', src: 'renault-megane.glb', length: 4.5, yaw: 0,
    roles: { '8_-_Default': 'chrome', Body: 'paint', material_0: 'black', '8_-_Defau': 'plate', Material_65732: 'redglass', Material_65743: 'redglass', Material_65734: 'dark', '8_-_Default1': 'lamp', Material_65736: 'chrome', '19_-_Default': 'rubber', Material_145: 'dark', Material_433: 'steel', '7_-_Default': 'rim', '20_-_Default': 'leather', '18_-_Default': 'steel', '24_-_Default': 'gloss', '4_-_Default': 'black', '21_-_Default': 'black', '23_-_Default': 'steel', '22_-_Default': 'steel', material: 'dark', Material_91: 'black', Material_1965: 'black', Material_65633: 'plate', '5_-_Default': 'lamp', '14_-_Default': 'glass', '11_-_Default': 'mirror', camarka: 'glass', camon: 'glass', sunroof: 'glassdark', farcam: 'lens' },
    colors: ['#8d9296', '#e8e8e5', '#23324f', '#6f1416', '#1a1b1d'], flake: 0.9,
    credit: { title: 'Renault Megane Sedan', by: 'Mona x Supercars', url: 'https://sketchfab.com/3d-models/renault-megane-sedan-0c0d6c54a2424feb95447400a5c5e50e', license: CC },
  },
  {
    id: 'egea', crease: 38, aoSkip: 0.04, group: 'gunluk', name: 'Fiat Egea', sub: 'Sedan, 2015 sonrası. Avrupa’daki adı Tipo', src: 'fiat-tipo.glb', length: 4.53, yaw: 0,
    roles: { body: 'paint', black: 'black', chrome: 'chrome', glass: 'glass', miror: 'mirror', front: 'chrome', frontlight: 'lens', rear: 'dark', rearligth: 'redglass', signal: 'amber', material: 'rubber', Color_002: 'rim', Color_008: 'rimdark', Color_009: 'dark', Material: 'drop', 'visionarq.mx_car_acryl_black': 'drop', 'visionarq.mx_car_plastic_black': 'drop', '00_-_Honda_Civic_-_Pneu': 'drop', '00_-_Porsche_Panamera_Turbo_S_Plastico_Preto': 'drop' },
    colors: ['#e9e9e6', '#7d8387', '#1f4f8c', '#8f1518', '#1b1c1e'], flake: 0.4,
    credit: { title: 'Fiat Tipo', by: 'Nieve5677', url: 'https://sketchfab.com/3d-models/fiat-tipo-7de9eb68ea394345931041ffd6b656a5', license: CC },
  },
  {
    id: 'corolla', crease: 38, group: 'gunluk', name: 'Toyota Corolla', sub: '11. nesil, 2013–2016', src: 'corolla14/scene.gltf', length: 4.62, yaw: 0,
    roles: { 'Material.010': 'plate', 'Material.008': 'black', 'main_paint.001': 'paint', main_paint: 'rim', plastic1: 'black', 'Material.005': 'red', 'Material.003': 'chrome', klosz: 'lens', invisible_dark: 'dark', miror: 'mirror', 'Material.013': 'dark', 'Material.004': 'glass' }, flat: true, texMax: 512,
    colors: ['#ececea', '#8b9094', '#5a1a1c', '#2b4a78', '#17181a'], flake: 0.5,
    credit: { title: '2014 Toyota Corolla E180 EU (with interior)', by: 'Armored Wave', url: 'https://sketchfab.com/3d-models/2014-toyota-corolla-e180-eu-with-interior-36f95efb0585464cae43a25a3b3392e8', license: CC },
  },
  {
    id: 'astra', crease: 38, aoSkip: 0.04, group: 'gunluk', name: 'Opel Astra', sub: '2. nesil (G). Model Chevrolet logolu Brezilya sürümü', src: 'chevrolet-astra.glb', length: 4.2, yaw: 90,
    roles: Object.fromEntries(Object.entries({ '016044103': 'black', '028136178': 'chrome', '030200038': 'black', '033007001': 'lens', '042230121': 'lens', '080000249': 'chrome', 117141254: 'amber', 176122068: 'amber', 186232076: 'lens', 231151164: 'black', 245255232: 'redglass', '004026059': 'glass', '007071002': 'dark', '020156110': 'leather', '034109046': 'paint', '036147049': 'rubber', '045009097': 'red', '072243033': 'dark', 111174033: 'chrome', 132184104: 'black', 156208232: 'lamp', 225138077: 'rim', 238016035: 'chrome', 239153152: 'red', 249140115: 'steel' }).map(([k, v]) => ['wire_' + k, v])),
    colors: ['#6f7478', '#e6e6e2', '#1d3d73', '#8c1a1a', '#1b1c1e'], flake: 0.8,
    credit: { title: '02_Chevrolet Astra', by: 'foxcgi', url: 'https://sketchfab.com/3d-models/02-chevrolet-astra-4dbf081570584f6d911fa6e009d35234', license: CC },
  },
  {
    id: 'passat', crease: 38, group: 'gunluk', name: 'Volkswagen Passat', sub: '5. nesil sedan (B5.5), 2000–2005', src: 'passat8/scene.gltf', length: 4.7, yaw: 0, flat: true,
    roles: { chrome: 'chrome', glass: 'glass', headlight: 'chrome', headlight_cover: 'lens', interior_metal: 'steel', lens: 'lens', mirror: 'mirror', paint: 'paint', plastic: 'black', plate: 'plate', rearlight: 'red', rearlight_cover: 'redglass', relfector_mirror: 'chrome', relfector_mirror_NONE: 'chrome', material: 'rim', sidemarker_front: 'amber', sidemarker_rear: 'red', trim: 'leather', tyre: 'rubber' },
    colors: ['#1f4a36', '#8d9296', '#e8e8e4', '#22355c', '#17181a'], flake: 0.8,
    credit: { title: 'Volkswagen Passat', by: 'I3D', url: 'https://sketchfab.com/3d-models/volkswagen-passat-480c0793f02b43d78b0d0c4a0eb6acb6', license: CC },
  },
  {
    id: 'civic', crease: 38, group: 'gunluk', name: 'Honda Civic', sub: '5. nesil hatchback, 1991–1995', src: 'honda-civic.glb', length: 4.07, yaw: 0,
    roles: { 'Material.005': 'rubber', velg: 'rim', 'Material.003': 'steel', Car_Paint: 'paint', 'Material.002': 'black', 'Material.004': 'black', Window_Glass: 'glassdark', tepian: 'black', 'Material.001': 'mirror' },
    colors: ['#a5161b', '#e8e8e4', '#1c3a6e', '#d6c92e', '#1b1c1e'], flake: 0.4,
    credit: { title: '1991 Honda Civic EG6', by: 'rifdanzz', url: 'https://sketchfab.com/3d-models/1991-honda-civic-eg6-f81da34570b145deb463fa091604d251', license: CC },
  },
  {
    id: 'corsa', platePush: 0.018, group: 'gunluk', name: 'Opel Corsa', sub: '6. nesil (F), 2019 sonrası', src: 'cor/scene.gltf', length: 4.06, yaw: 0,
    roles: { plate: 'plate', d_red: 'redglass', black_matt: 'black', chrome: 'chrome', body: 'paint', brakes1: 'steel', tire_mat4: 'rubber', black_shiny: 'gloss', silver: 'rim', interior: 'leather', d_glass: 'glass', black: 'dark', glass: 'lens', silver_d: 'steel', r_lights: 'red', r_glass: 'redglass', material: 'red' },
    colors: ['#c4501a', '#e9e9e6', '#7e858a', '#1f56a0', '#8d1519'], flake: 0.7,
    credit: { title: 'Opel Corsa 2020', by: 'Nieve5677', url: 'https://sketchfab.com/3d-models/opel-corsa-2020-d96f09893a344557a40551ef68d79d9b', license: CC },
  },
  {
    id: '3008', crease: 38, group: 'gunluk', name: 'Peugeot 3008', sub: '2. nesil, 2016–2023', src: 'peugeot-3008.glb', length: 4.45, yaw: -31.96, texMax: 1024,
    roles: { 'Material.002': 'dark', 'material_1.001': 'steel', 'Chrome.001': 'rim', 'rims_black.001': 'rimdark', 'Material.001': 'steel', 'Material.010': 'lamp', 'Material.015b.001': 'lamp', 'Material.015b.002': 'black', 'Material.021': 'red', 'Material.019': 'black', Metal_Bling_chrome: 'chrome', 'Material.013': 'black', 'Material.007': 'glass', 'Material.012': 'lens', 'Material.009': 'black', 'Material.020': 'black', 'Material.014': 'gloss', 'Material.015': 'steel', CarPaint_Flip1: 'paint', 'Material.008': 'black', 'Material.lar': 'red' },
    colors: ['#a3161b', '#e8e8e5', '#7f868b', '#1f3a5f', '#17181a'], flake: 0.8,
    credit: { title: 'Peugeot 3008', by: 'David_Holiday', url: 'https://sketchfab.com/3d-models/peugeot-3008-3e5e14fdb1f94f25a5b572caf518f55d', license: CC },
  },
  // --- Ekstra: ararken çıkan, çok detaylı modeller
  {
    id: 'skylark', group: 'ekstra', name: 'Buick Skylark', sub: 'Cabrio, 1953', src: 'buick-skylark-convertible.glb', length: 5.27, yaw: 0,
    roles: { material_11: 'steel', material_10: 'rubber', material_9: 'white', material_8: 'lamp', material_5: 'dark', material_7: 'red', material_1: 'chrome', material_3: 'leather', material_6: 'white', material_4: 'white', material_2: 'glass', material_0: 'paint' }, leather: '#5e0f12',
    colors: ['#16245e', '#7d1518', '#dfe0d6', '#4d8f8a', '#17181a'], flake: 0.8,
    credit: { title: '1953 Buick Skylark Convertible', by: 'everhard', url: 'https://sketchfab.com/3d-models/1953-buick-skylark-convertible-2c60afeb98c3492f8007ac509de7698b', license: CC },
  },
  {
    id: 'camaro', crease: 38, group: 'ekstra', name: 'Chevrolet Camaro', sub: 'Pro Touring, 1970', src: 'chevrolet-camaro-pro.glb', length: 4.78, yaw: 180,
    roles: { body: 'paint', chrome: 'chrome', material: 'black', silver: 'steel', material_9: 'caliper', grey: 'steel', lamp: 'lens', checker: 'amber', r_glass: 'redglass', d_glass: 'glass', glass: 'lens', wood: 'leather', material_5: 'leather', black: 'dark' },
    colors: ['#c2410c', '#1f2f6e', '#8d9296', '#7b1113', '#17181a'], flake: 1,
    credit: { title: '1970 Chevrolet Camaro Pro Touring', by: 'everhard', url: 'https://sketchfab.com/3d-models/1970-chevrolet-camaro-pro-touring-dfad2dbf7db0401bb4cad60f657ff765', license: CC },
  },
  {
    id: 'firebird', crease: 38, group: 'ekstra', name: 'Pontiac Firebird', sub: 'Trans Am, 1970', src: 'pontiac-firebird-trans.glb', length: 4.87, yaw: 90,
    roles: { body: 'paint', white: 'plate', silver: 'rim', material: 'rubber', black: 'dark', material_6: 'leather', d_glass: 'glass', chrome: 'chrome', orange: 'amber', o_glass: 'lens', lamp: 'lens', glass: 'lens', r_glass: 'redglass', plate: 'black' },
    colors: ['#e9e9e6', '#20406f', '#17181a', '#8d9296', '#7b1113'], flake: 0.5,
    credit: { title: '1970 Pontiac Firebird Trans Am', by: 'everhard', url: 'https://sketchfab.com/3d-models/1970-pontiac-firebird-trans-am-192ee303d279425b974ccfe4eb3edfff', license: CC },
  },
  {
    id: '930', crease: 38, group: 'ekstra', name: 'Porsche 911 Turbo', sub: '930, 1975', src: 'porsche-911-930.glb', length: 4.29, yaw: 0, texMax: 1024,
    roles: { glass: 'glass', paint: 'paint', coat: 'drop', black: 'dark', '930_chromes': 'chrome', '930_lights_refraction': 'lens', '930_wunderbaum': 'drop', material_0: 'drop', plate: 'black' },
    keep: { '930_lights': { metalness: 0, boost: 3 }, '930_plastics': { metalness: 0, roughness: 0.6 } },
    colors: ['#5c6063', '#b3201b', '#e2e2de', '#1d3f6b', '#c98f1a'], flake: 1,
    credit: { title: 'FREE 1975 Porsche 911 (930) Turbo', by: 'Lionsharp Studios', url: 'https://sketchfab.com/3d-models/free-1975-porsche-911-930-turbo-8568d9d14a994b9cae59499f0dbed21e', license: CC },
  },
  ...more,
];

// Marka, adın başından okunur; iki sözcüklü markalar burada
const iki = ['Land Rover', 'Rolls-Royce', 'Mercedes-Benz', 'Aston Martin', 'Alfa Romeo'];
export const brandOf = (c) => c.brand || iki.find((b) => c.name.startsWith(b)) || (c.name.startsWith('Mercedes-') ? 'Mercedes-Benz' : c.name.startsWith('Willys') ? 'Jeep' : c.name.split(' ')[0]);
