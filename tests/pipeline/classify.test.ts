import { test, expect } from 'vitest';
import { classify } from '../../tools/pipeline/classify.ts';
import { licenseFor } from '../../tools/pipeline/licenses.ts';
import type { SystemId } from '../../tools/pipeline/config.ts';

// ancestry = nomes-base dos ancestrais, do pai até a raiz (grupos reais do dump da Task 4)
test.each([
  ['skeletal', 'Femur', ['Bones of free part of lower limb', 'Bones of lower limb'], { layer: 'skeleton', tissue: 'bone' }],
  ['skeletal', 'Sinus of frontal bone', ['Frontal bone', 'Bones of cranium', 'Cranium'], { layer: 'skeleton', tissue: 'bone' }],
  ['skeletal', 'Thyroid cartilage', ['Laryngeal cartilages'], { layer: 'skeleton', tissue: 'cartilage' }],
  ['skeletal', 'Upper first molar', ['Posterior teeth', 'Teeth'], { layer: 'skeleton', tissue: 'tooth' }],
  ['muscular', 'Biceps brachii muscle', ['Muscles of arm', 'Muscles of upper limb'], { layer: 'muscles', tissue: 'muscle' }],
  ['muscular', 'Masseteric fascia', ['Fasciae of head', 'Fasciae'], { layer: 'fasciae', tissue: 'fascia' }],
  ['muscular', 'Fascia lata', ['Fasciae of lower limb', 'Fasciae'], { layer: 'fasciae', tissue: 'fascia' }],
  ['muscular', 'Calcaneal tendon', ['Muscles of leg'], { layer: 'muscles', tissue: 'tendon' }],
  ['muscular', '(Iliopectineal bursa)', ['Bursae of lower limb'], { layer: 'muscles', tissue: 'joint-capsule' }],
  ['cardiovascular', 'Abdominal aorta', ['Aorta', 'Systemic arteries', 'Arterial system'], { layer: 'arteries', tissue: 'artery' }],
  ['cardiovascular', 'Intrarenal arteries of left kidney', ['Left renal artery', 'Arterial system'], { layer: 'arteries', tissue: 'artery' }],
  ['cardiovascular', 'Circumflex artery of heart', ['Left coronary artery', 'Arteries of heart', 'Arterial system'], { layer: 'arteries', tissue: 'artery' }],
  ['cardiovascular', 'Left ventricle', ['Heart', 'Arterial system'], { layer: 'heart', tissue: 'heart' }],
  ['cardiovascular', 'Great saphenous vein', ['Systemic veins', 'Venous system'], { layer: 'veins', tissue: 'vein' }],
  ['cardiovascular', 'Great cardiac vein', ['Cardiac veins', 'Venous system'], { layer: 'veins', tissue: 'vein' }],
  ['nervous', 'Angular gyrus', ['Parietal lobe', 'Telencephalon', 'Cerebrum', 'Brain', 'Central nervous system'], { layer: 'brain', tissue: 'brain' }],
  ['nervous', 'Anterior horn of spinal cord', ['Grey matter of spinal cord', 'Spinal cord', 'Central nervous system'], { layer: 'brain', tissue: 'brain' }],
  ['nervous', 'Sciatic nerve', ['Spinal nerves', 'Peripheral nervous system'], { layer: 'nerves', tissue: 'nerve' }],
  ['nervous', 'Cochlea', ['Internal ear', 'Ear', 'Sense organs'], { layer: 'organs', tissue: 'organ' }],
  ['nervous', 'Eyeball', ['Eye', 'Sense organs'], { layer: 'organs', tissue: 'eye' }],
  ['visceral', 'Left medial segment of liver (IV)', ['Liver', 'Digestive system'], { layer: 'organs', tissue: 'liver' }],
  ['visceral', 'Stomach', ['Digestive canal', 'Digestive system'], { layer: 'organs', tissue: 'stomach' }],
  ['visceral', 'Kidney', ['Urinary system'], { layer: 'organs', tissue: 'kidney' }],
  ['visceral', 'Left main bronchus', ['Bronchi', 'Tracheobronchial tree', 'Respiratory system'], { layer: 'organs', tissue: 'lung' }],
  ['visceral', 'Parotid gland', ['Major salivary glands', 'Salivary glands', 'Mouth'], { layer: 'organs', tissue: 'gland' }],
  ['joints', 'Medial meniscus', ['Knee joint', 'Joints of lower limb'], { layer: 'joints', tissue: 'cartilage' }],
  ['joints', 'Anterior cruciate ligament', ['Knee joint'], { layer: 'joints', tissue: 'ligament' }],
  ['joints', 'Anterior meniscotibial ligament (Lateral meniscus)', ['Knee joint'], { layer: 'joints', tissue: 'ligament' }],
  ['joints', 'Articular capsule of hip joint', ['Hip joint'], { layer: 'joints', tissue: 'joint-capsule' }],
  ['regions', 'Eyelashes', ['Hairs'], { layer: 'hair', tissue: 'hair' }],
  ['regions', 'Pubic hairs', ['Hairs'], { layer: 'hair', tissue: 'hair' }],
  ['regions', 'Frontal region', ['Regions of epicranium', 'Regions of head'], { layer: 'skin', tissue: 'skin' }],
  ['lymphoid', 'Spleen', [], { layer: 'lymph', tissue: 'spleen' }],
  ['lymphoid', 'Palatine tonsil', ['Pharyngeal lymphoid ring'], { layer: 'lymph', tissue: 'lymph' }],
  ['references', 'Median plane', ['Sagittal planes'], { layer: 'references', tissue: 'reference' }],
] as const)('classify(%s, %s)', (sys, base, anc, exp) => {
  expect(classify(sys as SystemId, base, [...anc], [])).toEqual(exp);
});

test('áreas de origem/inserção viram camada própria', () => {
  expect(classify('skeletal', 'Plantar interossei muscles', ['Third metatarsal bone'], [], 'origin')).toEqual({ layer: 'attachments', tissue: 'attachment' });
  expect(classify('skeletal', 'Biceps brachii muscle', ['Radius'], [], 'insertion')).toEqual({ layer: 'attachments', tissue: 'attachment' });
});

test.each([
  ['visceral', 'Pleura', ['Respiratory system']],
  ['visceral', 'Greater omentum', ['Peritoneal structures', 'Abdominopelvic cavity']],
  ['visceral', 'Mesocolon', ['Peritoneal structures', 'Abdominopelvic cavity']],
  ['nervous', 'Cranial dura', ['Dura', 'Meninges', 'Central nervous system']],
] as const)('membranas que cobrem órgãos viram camada própria: %s %s', (sys, base, anc) => {
  expect(classify(sys as SystemId, base, [...anc], [])).toEqual({ layer: 'membranes', tissue: 'membrane' });
});

test('coleção Veins vira veia quando o ancestral não decide', () => {
  expect(classify('cardiovascular', 'Some vessel', [], [{ collection: 'Veins', subgroup: 'Veins-1' }])).toEqual({ layer: 'veins', tissue: 'vein' });
});

test('orelha interna é não comercial; o resto é CC BY-SA', () => {
  expect(licenseFor('nervous', 'Cochlea', ['Internal ear', 'Ear', 'Sense organs'])).toMatchObject({ license: 'CC-BY-NC-SA-4.0', nonCommercial: true });
  expect(licenseFor('nervous', 'Tympanic membrane', ['External ear', 'Ear'])).toEqual({ license: 'CC-BY-SA-4.0', nonCommercial: false });
  expect(licenseFor('visceral', 'Kidney', ['Urinary system'])).toEqual({ license: 'CC-BY-SA-4.0', nonCommercial: false });
});
