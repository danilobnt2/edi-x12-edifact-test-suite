# ANSI X12 & UN/EDIFACT Commercial Supply-Chain EDI Test Suite

[![Validate EDI Fixtures](https://github.com/danilobnt2/edi-x12-edifact-test-suite/actions/workflows/ci.yml/badge.svg)](https://github.com/danilobnt2/edi-x12-edifact-test-suite/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A clean, MIT-licensed, **100% synthetic** commercial supply-chain EDI test fixture suite and zero-dependency Node.js validator covering **ANSI X12 (005010)** and **UN/EDIFACT (D96A / D01B)** — including the delimiter, release-escape, SSCC-18 hierarchy, and control-count edge cases that break real ERP and logistics parsers.

> **Need to inspect, diff, validate, or batch-export ANSI X12 & UN/EDIFACT files to multi-sheet Excel (`.xlsx`), CSV, or JSON without uploading confidential trading-partner files to a server?**  
> Try **[EdiDock](https://edidock.com)** (Web App) or install the **[EdiDock Chrome Extension](https://chromewebstore.google.com/detail/hepenbinlhlcpojmpclehkclngedmegm)** — 100% browser-local UN/EDIFACT & ANSI X12 workbench (zero uploads).

---

## Supported Commercial Supply-Chain Standards & Guides

| Standard | Message Types Covered | Key Logistics / ERP Focus | Offline Guide |
| :--- | :--- | :--- | :--- |
| **ANSI X12 (005010)** | `850` PO, `855` PO Ack, `856` ASN, `810` Invoice, `846` Inventory, `997` Functional Ack | Exact 106-char `ISA` envelopes, `PO1`/`IT1`/`LIN` SKUs & GTINs, `HL` S→O→P→I trees, `MAN*GM` SSCC-18, `TDS` implied decimals | [X12 → Excel](https://edidock.com/x12-to-excel/) · [X12 850 PO → Excel](https://edidock.com/x12-850-po-to-excel/) · [X12 856 ASN Viewer](https://edidock.com/x12-856-asn-viewer/) |
| **UN/EDIFACT (D96A / D01B)** | `ORDERS`, `ORDRSP`, `DESADV`, `INVOIC`, `PRICAT`, `CONTRL` | `UNA` custom delimiters & comma decimals (`UNA:+,? '`), `?+` / `?'` release escaping, `CPS`/`PAC`/`GIN` SSCC-18 pallets | [EDIFACT → Excel](https://edidock.com/edifact-to-excel/) · [DESADV → Excel](https://edidock.com/edifact-desadv-excel/) · [INVOIC → Excel](https://edidock.com/edifact-invoic-to-excel/) |
| **Structural QA & Diff** | Valid + 4 Negative QA Fixtures | `ISA13/IEA02`, `ST02/SE02`, `SE01`, `UNB/UNZ`, `UNH/UNT`, `UNT01`, orphan `HL` parent checks | [EDI Diff & Validator](https://edidock.com/edi-segment-diff-validator/) |

*(Strictly commercial supply-chain, retail, and logistics EDI — contains zero healthcare/HIPAA claims or financial trading files.)*

---

## Real-World Parser Edge Cases Covered

1. **Exact 106-char ANSI X12 `ISA` Headers + Custom Delimiters (`|` / `>`):** Verifies dynamic ISA sniffing instead of hardcoding `*` and `:`.
2. **Multi-Transaction X12 Interchanges (`2× 850` inside one `ISA/GS`):** Tests splitting multiple `ST..SE` sets and verifying `GE01`.
3. **X12 `856` ASN 4-Level `HL` Hierarchy (`S → O → P → I`):** Tests pallet/carton `MAN*GM` SSCC-18 attribution across child items.
4. **X12 `810` `TDS` Implied-Decimal Totals + `SAC` Freight Charges:** Prevents `100×` invoice total bugs.
5. **X12 `997` Accepted & Rejected Acknowledgements (`AK3` / `AK4` / `AK9`):** Tests functional acknowledgment inspection.
6. **EDIFACT `UNA` European Decimal Comma (`UNA:+,? '`):** Tests `2832,00` numeric parsing on `INVOIC` (`MOA` / `PRI`).
7. **EDIFACT Release Character Escaping (`?+`, `?'`):** Prevents splitting descriptions like `Eurobox 600x400 mm ?+ Deckel` or `?'s`.
8. **EDIFACT Without `UNA` Segment:** Tests ISO 9735 default separators (`:`, `+`, `.`, `?`, `'`) when `UNA` is omitted.
9. **Negative QA Cases (`fixtures/invalid/`):** Deliberate `SE01`/`ST02` mismatch, orphan `HL` parent ID (`HL*3*77*P`), `ISA13/IEA02` mismatch, and EDIFACT `UNT01`/`UNH` mismatch.

---

## Quick Start

Requires **Node.js ≥ 18** (zero `npm install` needed — built-in Node modules only):

```bash
git clone https://github.com/danilobnt2/edi-x12-edifact-test-suite.git
cd edi-x12-edifact-test-suite

# Run the zero-dependency structural validator across all 20 fixtures
npm test

# Deterministically regenerate all 20 fixtures
npm run generate
```

---

## Fixture Directory Index

```text
fixtures/
├── x12/
│   ├── 01_x12_850_po_standard.x12
│   ├── 02_x12_850_custom_pipe_delimiter.x12
│   ├── 03_x12_855_po_acknowledgment.x12
│   ├── 04_x12_856_asn_sscc_hierarchy.x12
│   ├── 05_x12_810_commercial_invoice.x12
│   ├── 06_x12_846_inventory_advice.x12
│   ├── 07_x12_997_ack_accepted.x12
│   ├── 08_x12_997_ack_rejected_with_errors.x12
│   └── 09_x12_850_multi_transaction_batch.x12
├── edifact/
│   ├── 01_edifact_orders_d96a_escaped.edi
│   ├── 02_edifact_orders_no_una_implicit.edi
│   ├── 03_edifact_ordrsp_d96a.edi
│   ├── 04_edifact_desadv_d96a_sscc.edi
│   ├── 05_edifact_invoic_d96a_comma_decimal.edi
│   ├── 06_edifact_pricat_d01b.edi
│   └── 07_edifact_contrl_ack.edi
└── invalid/
    ├── 01_x12_se_count_and_ctrl_mismatch.x12
    ├── 02_x12_856_orphan_hl_parent.x12
    ├── 03_x12_isa_iea_control_mismatch.x12
    └── 04_edifact_unt_count_and_ref_mismatch.edi
```

---

## Disclaimer & License

All companies, GLNs, SKUs, GTINs, SSCC-18s, and addresses in this repository are **100% synthetic test data**. These fixtures are provided **"AS IS"** without warranty of any kind for software testing and QA purposes only; always verify production EDI interchanges against your trading partner's official implementation guide before ERP import or shipment.

Released under the [MIT License](LICENSE).
