import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const fixturesDir = path.join(root, 'fixtures');

function padRight(str, len) {
  return String(str).padEnd(len, ' ').slice(0, len);
}

function makeIsa({
  el = '*',
  comp = ':',
  rep = '^',
  term = '~',
  senderQual = 'ZZ',
  senderId = 'NORDICRETAIL',
  recvQual = 'ZZ',
  recvId = 'ALPHASUPPLY',
  date = '261227',
  time = '1030',
  version = '00501',
  ctrl = '000000850',
  usage = 'P',
} = {}) {
  const seg = [
    'ISA',
    '00',
    padRight('', 10),
    '00',
    padRight('', 10),
    padRight(senderQual, 2),
    padRight(senderId, 15),
    padRight(recvQual, 2),
    padRight(recvId, 15),
    padRight(date, 6),
    padRight(time, 4),
    padRight(rep, 1),
    padRight(version, 5),
    String(ctrl).padStart(9, '0').slice(-9),
    '0',
    padRight(usage, 1),
    padRight(comp, 1),
  ].join(el) + term;
  if (seg.length !== 106) {
    throw new Error(`ISA length must be 106 chars, got ${seg.length}`);
  }
  return seg;
}

function buildX12({ isaOpts = {}, gsFunc = 'PO', gsCtrl = '850', gsVer = '005010', txSets, el = '*', term = '~', ieaCtrlOverride, ieaCountOverride, geCountOverride }) {
  const isa = makeIsa({ ...isaOpts, el, term });
  const sender = isaOpts.senderId || 'NORDICRETAIL';
  const recv = isaOpts.recvId || 'ALPHASUPPLY';
  const isaCtrl = String(isaOpts.ctrl || '000000850').padStart(9, '0').slice(-9);
  const lines = [
    isa,
    `GS${el}${gsFunc}${el}${sender}${el}${recv}${el}20261227${el}1030${el}${gsCtrl}${el}X${el}${gsVer}${term}`,
  ];
  for (const tx of txSets) {
    const body = tx.segments.map((s) => (s.endsWith(term) ? s : s + term));
    const seCount = tx.seCountOverride ?? body.length + 2;
    const seCtrl = tx.seCtrlOverride ?? tx.ctrl;
    lines.push(`ST${el}${tx.type}${el}${tx.ctrl}${term}`);
    lines.push(...body);
    lines.push(`SE${el}${seCount}${el}${seCtrl}${term}`);
  }
  lines.push(`GE${el}${geCountOverride ?? txSets.length}${el}${gsCtrl}${term}`);
  lines.push(`IEA${el}${ieaCountOverride ?? 1}${el}${ieaCtrlOverride ?? isaCtrl}${term}`);
  return lines.join('\n') + '\n';
}

function buildEdifact({
  una = "UNA:+.? '",
  unbSender = '4012345000012:14',
  unbRecv = '4098765000099:14',
  unbCtrl = 'EDI0001',
  unhRef = '1',
  msgType = 'ORDERS:D:96A:UN:EAN008',
  segments,
  untCountOverride,
  untRefOverride,
  unzCountOverride,
  unzCtrlOverride,
}) {
  const out = [];
  if (una) out.push(una);
  out.push(`UNB+UNOC:3+${unbSender}+${unbRecv}+261227:0945+${unbCtrl}'`);
  out.push(`UNH+${unhRef}+${msgType}'`);
  out.push(...segments);
  const count = untCountOverride ?? segments.length + 2;
  out.push(`UNT+${count}+${untRefOverride ?? unhRef}'`);
  out.push(`UNZ+${unzCountOverride ?? 1}+${unzCtrlOverride ?? unbCtrl}'`);
  return out.join('\n') + '\n';
}

const fixtures = {
  // === ANSI X12 (9 Valid Commercial Supply-Chain Fixtures) ===
  'x12/01_x12_850_po_standard.x12': buildX12({
    isaOpts: { ctrl: '000000850' },
    gsFunc: 'PO',
    gsCtrl: '850',
    txSets: [
      {
        type: '850',
        ctrl: '0001',
        segments: [
          'BEG*00*SA*PO-2027-44109**20261227',
          'CUR*BY*USD',
          'REF*DP*042',
          'DTM*002*20270112',
          'N1*BY*Nordic Home Retail Inc*92*WH-001',
          'N3*400 Harbor Logistics Pkwy',
          'N4*Seattle*WA*98104*US',
          'N1*ST*Pacific Northwest DC 04*92*DC-04',
          'N3*1820 Freight Way',
          'N4*Tacoma*WA*98421*US',
          'N1*VN*Alpha Industrial Supply Co*92*VEND-882',
          'PO1*1*120*EA*14.50**VP*SKU-1001*UP*012345678905*BP*B-9001',
          'PID*F****Heavy-Duty Folding Storage Crate 45L',
          'PO1*2*60*CA*38.00**VP*SKU-2044*UP*012345678912*BP*B-9044',
          'PID*F****Thermal Shipping Labels 4x6 (Case of 12 Rolls)',
          'PO1*3*25*EA*22.40**VP*SKU-3090*UP*012345678929*BP*B-9090',
          'PID*F****Handheld Barcode Scanner Dock USB-C',
          'CTT*3*205',
          'AMT*TT*4580.00',
        ],
      },
    ],
  }),

  'x12/02_x12_850_custom_pipe_delimiter.x12': buildX12({
    isaOpts: { ctrl: '000000851', comp: '>', rep: '^' },
    el: '|',
    term: '~',
    gsFunc: 'PO',
    gsCtrl: '851',
    txSets: [
      {
        type: '850',
        ctrl: '0002',
        segments: [
          'BEG|00|NE|PO-PIPE-2027-09||20261227',
          'CUR|BY|USD',
          'DTM|002|20270115',
          'N1|BY|Metro Hardware Supply|92|MH-10',
          'N1|ST|Midwest Cross-Dock 02|92|MW-02',
          'PO1|1|50|EA|19.90||VP|PIPE-SKU-01|UP|098765432109',
          'PID|F||||Galvanized Steel Shelf Bracket 300mm',
          'CTT|1|50',
          'AMT|TT|995.00',
        ],
      },
    ],
  }),

  'x12/03_x12_855_po_acknowledgment.x12': buildX12({
    isaOpts: { ctrl: '000000855', senderId: 'ALPHASUPPLY', recvId: 'NORDICRETAIL' },
    gsFunc: 'PR',
    gsCtrl: '855',
    txSets: [
      {
        type: '855',
        ctrl: '0001',
        segments: [
          'BAK*00*AC*PO-2027-44109*20261227',
          'DTM*017*20270110',
          'N1*VN*Alpha Industrial Supply Co*92*VEND-882',
          'N1*BY*Nordic Home Retail Inc*92*WH-001',
          'PO1*1*120*EA*14.50**VP*SKU-1001*UP*012345678905',
          'ACK*IA*120*EA*068*20270108',
          'PO1*2*60*CA*38.00**VP*SKU-2044*UP*012345678912',
          'ACK*IB*60*CA*068*20270118',
          'CTT*2',
        ],
      },
    ],
  }),

  'x12/04_x12_856_asn_sscc_hierarchy.x12': buildX12({
    isaOpts: { ctrl: '000000856', senderId: 'ALPHASUPPLY', recvId: 'NORDICRETAIL' },
    gsFunc: 'SH',
    gsCtrl: '856',
    txSets: [
      {
        type: '856',
        ctrl: '0002',
        segments: [
          'BSN*00*ASN-2027-8812*20261228*1415*0001',
          'HL*1**S',
          'TD1*PLT*2****G*410*LB',
          'TD5*O*2*FXFE*M*FedEx Freight',
          'REF*BM*BOL-9941203',
          'DTM*011*20261228',
          'N1*SF*Alpha Industrial Supply Co*92*VEND-882',
          'N1*ST*Pacific Northwest DC 04*92*DC-04',
          'HL*2*1*O',
          'PRF*PO-2027-44109***20261227',
          'HL*3*2*P',
          'MAN*GM*0000123456000000018',
          'HL*4*3*I',
          'LIN*1*VP*SKU-1001*UP*012345678905',
          'SN1**120*EA',
          'PID*F****Heavy-Duty Folding Storage Crate 45L',
          'HL*5*2*P',
          'MAN*GM*0000123456000000025',
          'HL*6*5*I',
          'LIN*2*VP*SKU-2044*UP*012345678912',
          'SN1**60*CA',
          'PID*F****Thermal Shipping Labels 4x6 (Case of 12 Rolls)',
          'CTT*6',
        ],
      },
    ],
  }),

  'x12/05_x12_810_commercial_invoice.x12': buildX12({
    isaOpts: { ctrl: '000000810', senderId: 'ALPHASUPPLY', recvId: 'NORDICRETAIL' },
    gsFunc: 'IN',
    gsCtrl: '810',
    txSets: [
      {
        type: '810',
        ctrl: '0001',
        segments: [
          'BIG*20261229*INV-2027-9001*20261227*PO-2027-44109',
          'CUR*SE*USD',
          'ITD*01*3*****30',
          'DTM*011*20261228',
          'N1*SE*Alpha Industrial Supply Co*92*VEND-882',
          'N1*BT*Nordic Home Retail AP*92*AP-001',
          'IT1*1*120*EA*14.50**VP*SKU-1001*UP*012345678905',
          'PID*F****Heavy-Duty Folding Storage Crate 45L',
          'IT1*2*60*CA*38.00**VP*SKU-2044*UP*012345678912',
          'PID*F****Thermal Shipping Labels 4x6 (Case of 12 Rolls)',
          'SAC*C*D240***18500*******Freight Charge',
          'TDS*420500',
          'CTT*2',
        ],
      },
    ],
  }),

  'x12/06_x12_846_inventory_advice.x12': buildX12({
    isaOpts: { ctrl: '000000846', senderId: 'ALPHASUPPLY', recvId: 'NORDICRETAIL' },
    gsFunc: 'IB',
    gsCtrl: '846',
    txSets: [
      {
        type: '846',
        ctrl: '0001',
        segments: [
          'BIA*00*MB*INV-SNAP-20261227*20261227*0800',
          'N1*WH*Alpha Central Fulfillment*92*WH-CENTRAL',
          'LIN*1*VP*SKU-1001*UP*012345678905',
          'PID*F****Heavy-Duty Folding Storage Crate 45L',
          'QTY*33*1450*EA',
          'LIN*2*VP*SKU-2044*UP*012345678912',
          'PID*F****Thermal Shipping Labels 4x6 (Case of 12 Rolls)',
          'QTY*33*320*CA',
          'CTT*2',
        ],
      },
    ],
  }),

  'x12/07_x12_997_ack_accepted.x12': buildX12({
    isaOpts: { ctrl: '000000997', senderId: 'ALPHASUPPLY', recvId: 'NORDICRETAIL' },
    gsFunc: 'FA',
    gsCtrl: '997',
    txSets: [
      {
        type: '997',
        ctrl: '0001',
        segments: [
          'AK1*PO*850',
          'AK2*850*0001',
          'AK5*A',
          'AK9*A*1*1*1',
        ],
      },
    ],
  }),

  'x12/08_x12_997_ack_rejected_with_errors.x12': buildX12({
    isaOpts: { ctrl: '000000998', senderId: 'NORDICRETAIL', recvId: 'ALPHASUPPLY' },
    gsFunc: 'FA',
    gsCtrl: '998',
    txSets: [
      {
        type: '997',
        ctrl: '0002',
        segments: [
          'AK1*SH*856',
          'AK2*856*0002',
          'AK3*MAN*13**8',
          'AK4*2*116*7*BADSSCC',
          'AK5*R*5',
          'AK9*R*1*1*0',
        ],
      },
    ],
  }),

  'x12/09_x12_850_multi_transaction_batch.x12': buildX12({
    isaOpts: { ctrl: '000000859' },
    gsFunc: 'PO',
    gsCtrl: '859',
    txSets: [
      {
        type: '850',
        ctrl: '0001',
        segments: [
          'BEG*00*SA*PO-BATCH-A1**20261227',
          'CUR*BY*USD',
          'N1*BY*Nordic Home Retail Inc*92*WH-001',
          'PO1*1*40*EA*10.00**VP*SKU-A1',
          'PID*F****Warehouse Bin Divider Kit',
          'CTT*1*40',
          'AMT*TT*400.00',
        ],
      },
      {
        type: '850',
        ctrl: '0002',
        segments: [
          'BEG*00*SA*PO-BATCH-B2**20261227',
          'CUR*BY*USD',
          'N1*BY*Nordic Home Retail Inc*92*WH-002',
          'PO1*1*80*EA*12.50**VP*SKU-B2',
          'PID*F****Pallet Corner Protector Board 120cm',
          'CTT*1*80',
          'AMT*TT*1000.00',
        ],
      },
    ],
  }),

  // === UN/EDIFACT (7 Valid Commercial Supply-Chain Fixtures) ===
  'edifact/01_edifact_orders_d96a_escaped.edi': buildEdifact({
    unbCtrl: 'ORD0001',
    msgType: 'ORDERS:D:96A:UN:EAN008',
    segments: [
      "BGM+220+DE-PO-2027-7741+9'",
      "DTM+137:20261227:102'",
      "DTM+2:20270109:102'",
      "NAD+BY+4012345000012::9++Rhein Handels GmbH+Industriestrasse 18+Koeln++50667+DE'",
      "NAD+SU+4098765000099::9++EuroPack Logistics S.r.l.+Via Emilia 42+Bologna++40121+IT'",
      "NAD+DP+4012345000088::9++Rhein Zentrallager West+Logistikring 5+Duisburg++47051+DE'",
      "CUX+2:EUR:9'",
      "LIN+1++4006381333931:EN'",
      "PIA+1+EP-CRATE-600:SA'",
      "IMD+F++:::Eurobox 600x400 mm ?+ Deckel (Verstaerkt)'",
      "QTY+21:240:PCE'",
      "PRI+AAA:11.80:CT'",
      "MOA+203:2832.00'",
      "LIN+2++4006381333948:EN'",
      "PIA+1+EP-PAL-1200:SA'",
      "IMD+F++:::Europalette EPAL 1200x800 mm?'s Serie'",
      "QTY+21:40:PCE'",
      "PRI+AAA:19.50:CT'",
      "MOA+203:780.00'",
      "UNS+S'",
      "MOA+86:3612.00'",
      "CNT+2:2'",
    ],
  }),

  'edifact/02_edifact_orders_no_una_implicit.edi': buildEdifact({
    una: null,
    unbCtrl: 'ORD0002',
    msgType: 'ORDERS:D:96A:UN:EAN008',
    segments: [
      "BGM+220+FR-PO-2027-105+9'",
      "DTM+137:20261227:102'",
      "NAD+BY+3012345000018::9++Atelier Distribution SAS+14 Rue du Port+Lyon++69007+FR'",
      "NAD+SU+4098765000099::9++EuroPack Logistics S.r.l.+Via Emilia 42+Bologna++40121+IT'",
      "CUX+2:EUR:9'",
      "LIN+1++4006381333955:EN'",
      "PIA+1+EP-TAPE-50:SA'",
      "IMD+F++:::Ruban Adjesif Kraft 50mm'",
      "QTY+21:500:PCE'",
      "PRI+AAA:2.10:CT'",
      "MOA+203:1050.00'",
      "UNS+S'",
      "MOA+86:1050.00'",
      "CNT+2:1'",
    ],
  }),

  'edifact/03_edifact_ordrsp_d96a.edi': buildEdifact({
    unbSender: '4098765000099:14',
    unbRecv: '4012345000012:14',
    unbCtrl: 'RSP0001',
    msgType: 'ORDRSP:D:96A:UN:EAN005',
    segments: [
      "BGM+231+RSP-2027-7741+29'",
      "DTM+137:20261227:102'",
      "RFF+ON:DE-PO-2027-7741'",
      "NAD+SU+4098765000099::9++EuroPack Logistics S.r.l.+Via Emilia 42+Bologna++40121+IT'",
      "NAD+BY+4012345000012::9++Rhein Handels GmbH+Industriestrasse 18+Koeln++50667+DE'",
      "CUX+2:EUR:9'",
      "LIN+1+5+4006381333931:EN'",
      "PIA+1+EP-CRATE-600:SA'",
      "QTY+113:240:PCE'",
      "PRI+AAA:11.80:CT'",
      "UNS+S'",
      "CNT+2:1'",
    ],
  }),

  'edifact/04_edifact_desadv_d96a_sscc.edi': buildEdifact({
    unbSender: '4098765000099:14',
    unbRecv: '4012345000012:14',
    unbCtrl: 'DES0002',
    msgType: 'DESADV:D:96A:UN:EAN005',
    segments: [
      "BGM+351+ASN-IT-2027-309+9'",
      "DTM+137:20261229:102'",
      "DTM+11:20261229:102'",
      "RFF+ON:DE-PO-2027-7741'",
      "NAD+SU+4098765000099::9++EuroPack Logistics S.r.l.+Via Emilia 42+Bologna++40121+IT'",
      "NAD+DP+4012345000088::9++Rhein Zentrallager West+Logistikring 5+Duisburg++47051+DE'",
      "CPS+1'",
      "CPS+2+1'",
      "PAC+1++201'",
      "MEA+PD+AAB+KGM:315'",
      "PCI+33E'",
      "GIN+BJ+340987650000001234'",
      "LIN+1++4006381333931:EN'",
      "PIA+1+EP-CRATE-600:SA'",
      "IMD+F++:::Eurobox 600x400 mm ?+ Deckel'",
      "QTY+12:240:PCE'",
      "CPS+3+1'",
      "PAC+1++201'",
      "MEA+PD+AAB+KGM:640'",
      "PCI+33E'",
      "GIN+BJ+340987650000001241'",
      "LIN+2++4006381333948:EN'",
      "PIA+1+EP-PAL-1200:SA'",
      "IMD+F++:::Europalette EPAL 1200x800 mm'",
      "QTY+12:40:PCE'",
      "CNT+2:2'",
    ],
  }),

  'edifact/05_edifact_invoic_d96a_comma_decimal.edi': buildEdifact({
    una: "UNA:+,? '",
    unbSender: '4098765000099:14',
    unbRecv: '4012345000012:14',
    unbCtrl: 'INV0005',
    msgType: 'INVOIC:D:96A:UN:EAN008',
    segments: [
      "BGM+380+IT-INV-2027-5501+9'",
      "DTM+137:20261230:102'",
      "RFF+ON:DE-PO-2027-7741'",
      "NAD+SU+4098765000099::9++EuroPack Logistics S.r.l.+Via Emilia 42+Bologna++40121+IT'",
      "NAD+BY+4012345000012::9++Rhein Handels GmbH+Industriestrasse 18+Koeln++50667+DE'",
      "CUX+2:EUR:4'",
      "LIN+1++4006381333931:EN'",
      "PIA+1+EP-CRATE-600:SA'",
      "IMD+F++:::Eurobox 600x400 mm ?+ Deckel'",
      "QTY+47:240:PCE'",
      "MOA+203:2832,00'",
      "PRI+AAA:11,80:CT'",
      "LIN+2++4006381333948:EN'",
      "PIA+1+EP-PAL-1200:SA'",
      "IMD+F++:::Europalette EPAL 1200x800 mm'",
      "QTY+47:40:PCE'",
      "MOA+203:780,00'",
      "PRI+AAA:19,50:CT'",
      "UNS+S'",
      "MOA+79:3612,00'",
      "MOA+86:3612,00'",
      "CNT+2:2'",
    ],
  }),

  'edifact/06_edifact_pricat_d01b.edi': buildEdifact({
    unbSender: '4098765000099:14',
    unbRecv: '4012345000012:14',
    unbCtrl: 'PRC0006',
    msgType: 'PRICAT:D:01B:UN:EAN009',
    segments: [
      "BGM+9+CAT-2027-Q1+9'",
      "DTM+137:20261227:102'",
      "NAD+SU+4098765000099::9++EuroPack Logistics S.r.l.'",
      "CUX+2:EUR:8'",
      "LIN+1++4006381333931:SRV'",
      "PIA+1+EP-CRATE-600:SA'",
      "IMD+F++:::Eurobox 600x400 mm'",
      "PRI+AAA:11.80'",
      "LIN+2++4006381333948:SRV'",
      "PIA+1+EP-PAL-1200:SA'",
      "IMD+F++:::Europalette EPAL 1200x800 mm'",
      "PRI+AAA:19.50'",
    ],
  }),

  'edifact/07_edifact_contrl_ack.edi': buildEdifact({
    unbSender: '4012345000012:14',
    unbRecv: '4098765000099:14',
    unbCtrl: 'CTL0007',
    msgType: 'CONTRL:D:96A:UN',
    segments: [
      "UCI+DES0002+4098765000099:14+4012345000012:14+7'",
      "UCM+1+DESADV:D:96A:UN:EAN005+7'",
    ],
  }),

  // === Negative QA Fixtures (4 Deliberately Invalid Files) ===
  'invalid/01_x12_se_count_and_ctrl_mismatch.x12': buildX12({
    isaOpts: { ctrl: '000000901' },
    gsFunc: 'PO',
    gsCtrl: '901',
    txSets: [
      {
        type: '850',
        ctrl: '0001',
        seCountOverride: 99,
        seCtrlOverride: '9999',
        segments: [
          'BEG*00*SA*PO-BAD-SE01**20261227',
          'PO1*1*10*EA*5.00**VP*BAD-1',
          'CTT*1',
        ],
      },
    ],
  }),

  'invalid/02_x12_856_orphan_hl_parent.x12': buildX12({
    isaOpts: { ctrl: '000000902', senderId: 'ALPHASUPPLY', recvId: 'NORDICRETAIL' },
    gsFunc: 'SH',
    gsCtrl: '902',
    txSets: [
      {
        type: '856',
        ctrl: '0001',
        segments: [
          'BSN*00*ASN-ORPHAN-HL*20261228*1500*0001',
          'HL*1**S',
          'HL*2*1*O',
          'HL*3*77*P',
          'MAN*GM*0000123456000000099',
          'CTT*3',
        ],
      },
    ],
  }),

  'invalid/03_x12_isa_iea_control_mismatch.x12': buildX12({
    isaOpts: { ctrl: '000000903' },
    ieaCtrlOverride: '000000999',
    gsFunc: 'PO',
    gsCtrl: '903',
    txSets: [
      {
        type: '850',
        ctrl: '0001',
        segments: [
          'BEG*00*SA*PO-BAD-ISA**20261227',
          'PO1*1*5*EA*10.00**VP*BAD-2',
          'CTT*1',
        ],
      },
    ],
  }),

  'invalid/04_edifact_unt_count_and_ref_mismatch.edi': buildEdifact({
    unbCtrl: 'BAD0004',
    unhRef: '1',
    untCountOverride: 42,
    untRefOverride: '99',
    msgType: 'ORDERS:D:96A:UN:EAN008',
    segments: [
      "BGM+220+DE-BAD-UNT+9'",
      "DTM+137:20261227:102'",
      "LIN+1++4006381333931:EN'",
      "QTY+21:10:PCE'",
      "CNT+2:1'",
    ],
  }),
};

for (const [rel, content] of Object.entries(fixtures)) {
  const target = path.join(fixturesDir, rel);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content, 'utf8');
}

console.log(`Generated ${Object.keys(fixtures).length} synthetic commercial EDI fixtures in fixtures/.`);
