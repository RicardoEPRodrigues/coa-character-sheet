import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import * as pdfjsLib from './node_modules/pdfjs-dist/legacy/build/pdf.mjs';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const HANDBOOKS_DIR = path.join(ROOT_DIR, 'handbooks');
const EXTRACTED_DIR = path.join(ROOT_DIR, 'extracted');
const BLANK_SHEET_PDF = path.join(ROOT_DIR, '5E_CharacterSheet_Fillable.pdf');

const PDFJS_ROOT = path.resolve(import.meta.dirname, 'node_modules', 'pdfjs-dist');
const CMAP_URL = pathToFileURL(path.join(PDFJS_ROOT, 'cmaps')).href + '/';
const STANDARD_FONTS_URL = pathToFileURL(path.join(PDFJS_ROOT, 'standard_fonts')).href + '/';

// Collect all files recursively
function walkFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function escapeMdCell(text) {
  return String(text ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanText(str) {
  return String(str ?? '')
    .replace(/\u0000/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\ufb01/g, 'fi')
    .replace(/\ufb02/g, 'fl')
    .replace(/\ufb00/g, 'ff')
    .replace(/\ufb03/g, 'ffi')
    .replace(/\ufb04/g, 'ffl');
}

// Resolve outline items recursively with destination page numbers
async function extractOutline(pdfDoc, items, depth = 0, out = []) {
  if (!items || !items.length) return out;
  for (const item of items) {
    let pageNum = null;
    try {
      let dest = item.dest;
      if (typeof dest === 'string') {
        dest = await pdfDoc.getDestination(dest);
      }
      if (Array.isArray(dest) && dest[0]) {
        const idx = await pdfDoc.getPageIndex(dest[0]);
        pageNum = idx + 1;
      }
    } catch {
      // Ignore unresolvable destinations
    }
    const title = cleanText(item.title || '').replace(/\s+/g, ' ').trim();
    if (title) {
      out.push({ depth, title, pageNum });
    }
    if (item.items && item.items.length > 0) {
      await extractOutline(pdfDoc, item.items, depth + 1, out);
    }
  }
  return out;
}

// Determine font style hints from PDF fontName and styles map
function getFontStyle(fontName, styles) {
  const styleObj = styles?.[fontName] || {};
  const combined = `${fontName || ''} ${styleObj.fontFamily || ''}`.toLowerCase();
  const isBold = /bold|black|heavy|demi|semibold|-bd|bd$|medi/i.test(combined);
  const isItalic = /italic|oblique|-it|it$/i.test(combined);
  return { isBold, isItalic };
}

// Group raw pdfjs text items into positioned runs & lines
function extractPagePositionedItems(textContent, styles, pageHeight, pageWidth) {
  const raw = [];
  for (const item of textContent.items) {
    if (!('str' in item)) continue;
    const str = cleanText(item.str);
    if (!str.trim()) continue;
    const tx = item.transform;
    const fontSize = Math.hypot(tx[0], tx[1]) || Math.abs(tx[3]) || item.height || 10;
    const x = tx[4];
    const yPdf = tx[5];
    const topY = pageHeight - yPdf;
    const width = item.width > 0 ? item.width : str.length * fontSize * 0.45;
    if (x < -50 || x > pageWidth + 50 || topY < -50 || topY > pageHeight + 50) continue;
    const { isBold, isItalic } = getFontStyle(item.fontName, styles);
    raw.push({
      str,
      x,
      xEnd: x + width,
      width,
      topY,
      fontSize: Number(fontSize.toFixed(2)),
      isBold,
      isItalic,
    });
  }

  // Deduplicate overlapping CSS text-shadow / outline renders (common in Homebrewery PDFs)
  const deduped = [];
  for (const it of raw) {
    const trimmed = it.str.trim();
    if (trimmed.length > 0) {
      const isShadowDup = deduped.some(
        (prev) =>
          prev.str.trim() === trimmed &&
          Math.abs(prev.x - it.x) <= 3.2 &&
          Math.abs(prev.topY - it.topY) <= 3.2 &&
          Math.abs(prev.fontSize - it.fontSize) <= 1.2
      );
      if (isShadowDup) continue;
    }
    deduped.push(it);
  }
  return deduped;
}

// Re-attach decorative drop-cap letters (e.g. 'W' + 'ARCRAFT' -> 'WARCRAFT') before building scanlines
function mergeDropCaps(items, bodyFontSize) {
  if (!items.length) return items;
  const dropCaps = items.filter(
    (it) =>
      it.str.trim().length === 1 &&
      /^[A-Z]$/.test(it.str.trim()) &&
      it.fontSize >= bodyFontSize * 2.2
  );
  if (!dropCaps.length) return items;

  const consumed = new Set();
  for (const dc of dropCaps) {
    // Find topmost body-sized text item immediately to the right of the drop-cap box
    let bestTarget = null;
    for (const cand of items) {
      if (cand === dc || consumed.has(cand)) continue;
      if (cand.fontSize >= bodyFontSize * 1.8) continue;
      if (!cand.str.trim()) continue;
      const dx = cand.x - dc.xEnd;
      const minTopY = dc.topY - dc.fontSize * 0.95;
      const maxTopY = dc.topY + 4;
      if (dx >= -6 && dx <= 16 && cand.topY >= minTopY && cand.topY <= maxTopY) {
        if (!bestTarget || cand.topY < bestTarget.topY || (Math.abs(cand.topY - bestTarget.topY) <= 2 && cand.x < bestTarget.x)) {
          bestTarget = cand;
        }
      }
    }
    if (bestTarget) {
      bestTarget.str = dc.str.trim() + bestTarget.str.replace(/^\s+/, '');
      bestTarget.width = bestTarget.xEnd - dc.x;
      bestTarget.x = dc.x;
      consumed.add(dc);
    }
  }

  return consumed.size > 0 ? items.filter((it) => !consumed.has(it)) : items;
}

// Group items on near-identical baselines into horizontal scanlines, and within a scanline into segments
function buildScanlines(items) {
  if (!items.length) return [];
  const sorted = [...items].sort((a, b) => a.topY - b.topY || a.x - b.x);
  const lineGroups = [];

  for (const it of sorted) {
    // Find best matching recent scanline within tolerance
    let matched = null;
    for (let i = lineGroups.length - 1; i >= 0 && i >= lineGroups.length - 4; i--) {
      const grp = lineGroups[i];
      const tol = Math.max(2.8, Math.min(grp.avgFontSize, it.fontSize) * 0.38);
      if (Math.abs(grp.topY - it.topY) <= tol) {
        matched = grp;
        break;
      }
    }
    if (matched) {
      matched.items.push(it);
      const n = matched.items.length;
      matched.topY = (matched.topY * (n - 1) + it.topY) / n;
      matched.avgFontSize = (matched.avgFontSize * (n - 1) + it.fontSize) / n;
    } else {
      lineGroups.push({
        topY: it.topY,
        avgFontSize: it.fontSize,
        items: [it],
      });
    }
  }

  lineGroups.sort((a, b) => a.topY - b.topY);

  const scanlines = [];
  for (const grp of lineGroups) {
    const rowItems = grp.items.sort((a, b) => a.x - b.x);
    const segments = [];
    for (const it of rowItems) {
      if (!segments.length) {
        segments.push({
          x: it.x,
          xEnd: it.xEnd,
          topY: grp.topY,
          fontSize: it.fontSize,
          runs: [it],
        });
        continue;
      }
      const prev = segments[segments.length - 1];
      const gap = it.x - prev.xEnd;
      const maxWordGap = Math.max(prev.fontSize, it.fontSize) * 0.52;

      // Merge bullet glyph with its immediate text if close
      const prevText = prev.runs.map((r) => r.str).join('').trim();
      const isBulletPrefix = /^[•▪◦‣\-–—*]$/.test(prevText) && gap < prev.fontSize * 2.0;

      if (gap <= maxWordGap || isBulletPrefix) {
        // Add space if there is a visible word gap and neither side already has space
        if (gap > Math.min(prev.fontSize, it.fontSize) * 0.14) {
          const prevLast = prev.runs[prev.runs.length - 1].str;
          if (!prevLast.endsWith(' ') && !it.str.startsWith(' ')) {
            prev.runs.push({
              str: ' ',
              x: prev.xEnd,
              xEnd: it.x,
              width: gap,
              topY: grp.topY,
              fontSize: it.fontSize,
              isBold: prev.runs[prev.runs.length - 1].isBold && it.isBold,
              isItalic: prev.runs[prev.runs.length - 1].isItalic && it.isItalic,
            });
          }
        }
        prev.runs.push(it);
        prev.xEnd = Math.max(prev.xEnd, it.xEnd);
        prev.fontSize = Math.max(prev.fontSize, it.fontSize);
      } else {
        segments.push({
          x: it.x,
          xEnd: it.xEnd,
          topY: grp.topY,
          fontSize: it.fontSize,
          runs: [it],
        });
      }
    }

    // Finalize segment text
    const cleanSegments = segments
      .map((seg) => {
        const rawText = seg.runs.map((r) => r.str).join('').replace(/\s+/g, ' ').trim();
        const nonSpaceRuns = seg.runs.filter((r) => r.str.trim().length > 0);
        const allBold = nonSpaceRuns.length > 0 && nonSpaceRuns.every((r) => r.isBold);
        const allItalic = nonSpaceRuns.length > 0 && nonSpaceRuns.every((r) => r.isItalic);
        return {
          ...seg,
          text: rawText,
          width: seg.xEnd - seg.x,
          allBold,
          allItalic,
        };
      })
      .filter((seg) => seg.text.length > 0);

    if (cleanSegments.length > 0) {
      scanlines.push({
        topY: grp.topY,
        fontSize: Math.max(...cleanSegments.map((s) => s.fontSize)),
        segments: cleanSegments,
        minX: cleanSegments[0].x,
        maxX: cleanSegments[cleanSegments.length - 1].xEnd,
      });
    }
  }

  return scanlines;
}

// Format a single segment's runs preserving inline bold/italic lead-ins
function formatSegmentMarkdown(seg, isHeading = false) {
  if (isHeading) return seg.text;
  const nonSpace = seg.runs.filter((r) => r.str.trim().length > 0);
  if (!nonSpace.length) return '';

  if (seg.allBold && seg.allItalic) return `***${seg.text}***`;
  if (seg.allBold) return `**${seg.text}**`;
  if (seg.allItalic) return `*${seg.text}*`;

  // Reconstruct run-level bold/italic transitions cleanly
  let out = '';
  let i = 0;
  while (i < seg.runs.length) {
    const b = seg.runs[i].isBold;
    const it = seg.runs[i].isItalic;
    let chunk = '';
    while (i < seg.runs.length && seg.runs[i].isBold === b && seg.runs[i].isItalic === it) {
      chunk += seg.runs[i].str;
      i++;
    }
    chunk = chunk.replace(/\s+/g, ' ');
    if (!chunk.trim()) {
      out += chunk;
    } else {
      const lead = chunk.startsWith(' ') ? ' ' : '';
      const trail = chunk.endsWith(' ') ? ' ' : '';
      const core = chunk.trim();
      if (b && it) out += `${lead}***${core}***${trail}`;
      else if (b) out += `${lead}**${core}**${trail}`;
      else if (it) out += `${lead}*${core}*${trail}`;
      else out += `${lead}${core}${trail}`;
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

// Determine whether a page has a two-column layout and partition scanlines into ordered regions
function partitionPageRegions(scanlines, pageWidth, bodyFontSize) {
  if (!scanlines.length) return [];
  const midX = pageWidth / 2;
  const gutterHalf = Math.max(6, pageWidth * 0.012);

  // Check if page actually uses 2 columns
  let leftOnlyOrDualCount = 0;
  let rightSideLines = 0;
  let crossingBodyLines = 0;

  for (const line of scanlines) {
    if (line.fontSize > bodyFontSize * 1.3) continue;
    const crossesMid = line.segments.some((s) => s.x < midX - gutterHalf && s.xEnd > midX + gutterHalf);
    if (crossesMid) {
      crossingBodyLines++;
    } else {
      const hasLeft = line.segments.some((s) => s.xEnd <= midX + gutterHalf);
      const hasRight = line.segments.some((s) => s.x >= midX - gutterHalf);
      if (hasLeft || hasRight) leftOnlyOrDualCount++;
      if (hasRight && !crossesMid) rightSideLines++;
    }
  }

  const isTwoColPage = rightSideLines >= 5 && leftOnlyOrDualCount > crossingBodyLines * 1.5;
  if (!isTwoColPage) {
    return [{ type: 'full', lines: scanlines }];
  }

  // Classify each scanline as 'full' or 'col'
  const lineTypes = scanlines.map((line) => {
    const crossesMid = line.segments.some((s) => s.x < midX - gutterHalf && s.xEnd > midX + gutterHalf);
    if (crossesMid) return 'full';

    // Full-width multi-column table row check: >=3 segments spanning across both halves,
    // where segments are relatively narrow table cells rather than two wide prose columns
    const spansBothSides = line.minX < pageWidth * 0.35 && line.maxX > pageWidth * 0.65;
    if (spansBothSides && line.segments.length >= 3) {
      const maxSegWidth = Math.max(...line.segments.map((s) => s.width));
      if (maxSegWidth < pageWidth * 0.38) {
        return 'full';
      }
    }

    // Centered single full-width title near midX with large font
    if (line.segments.length === 1 && line.fontSize >= bodyFontSize * 1.45) {
      const s = line.segments[0];
      const center = (s.x + s.xEnd) / 2;
      if (Math.abs(center - midX) < pageWidth * 0.12) {
        return 'full';
      }
    }

    return 'col';
  });

  // Smooth single-line full-width table continuation rows (e.g. a wrapped row inside a full-width table)
  for (let i = 1; i < lineTypes.length - 1; i++) {
    if (lineTypes[i] === 'col' && lineTypes[i - 1] === 'full' && lineTypes[i + 1] === 'full') {
      const dyPrev = scanlines[i].topY - scanlines[i - 1].topY;
      const dyNext = scanlines[i + 1].topY - scanlines[i].topY;
      if (dyPrev < bodyFontSize * 2.2 && dyNext < bodyFontSize * 2.2) {
        lineTypes[i] = 'full';
      }
    }
  }

  // Group contiguous bands
  const regions = [];
  let i = 0;
  while (i < scanlines.length) {
    const t = lineTypes[i];
    const band = [];
    while (i < scanlines.length && lineTypes[i] === t) {
      band.push(scanlines[i]);
      i++;
    }
    if (t === 'full') {
      regions.push({ type: 'full', lines: band });
    } else {
      const leftLines = [];
      const rightLines = [];
      for (const line of band) {
        const lSegs = line.segments.filter((s) => (s.x + s.xEnd) / 2 < midX);
        const rSegs = line.segments.filter((s) => (s.x + s.xEnd) / 2 >= midX);
        if (lSegs.length) {
          leftLines.push({
            topY: line.topY,
            fontSize: Math.max(...lSegs.map((s) => s.fontSize)),
            segments: lSegs,
            minX: lSegs[0].x,
            maxX: lSegs[lSegs.length - 1].xEnd,
          });
        }
        if (rSegs.length) {
          rightLines.push({
            topY: line.topY,
            fontSize: Math.max(...rSegs.map((s) => s.fontSize)),
            segments: rSegs,
            minX: rSegs[0].x,
            maxX: rSegs[rSegs.length - 1].xEnd,
          });
        }
      }
      if (leftLines.length) regions.push({ type: 'left-col', lines: leftLines });
      if (rightLines.length) regions.push({ type: 'right-col', lines: rightLines });
    }
  }

  return regions;
}

// Render a block of multi-segment lines as a Markdown table
function renderTableBlock(tableLines) {
  // Cluster segment start X positions into column buckets
  const xSamples = [];
  for (const line of tableLines) {
    if (line.segments.length >= 2) {
      for (const seg of line.segments) {
        xSamples.push(seg.x);
      }
    }
  }
  xSamples.sort((a, b) => a - b);

  const colAnchors = [];
  const clusterTol = 10;
  for (const x of xSamples) {
    if (!colAnchors.length) {
      colAnchors.push({ sum: x, count: 1, center: x });
    } else {
      const last = colAnchors[colAnchors.length - 1];
      if (Math.abs(x - last.center) <= clusterTol) {
        last.sum += x;
        last.count += 1;
        last.center = last.sum / last.count;
      } else {
        colAnchors.push({ sum: x, count: 1, center: x });
      }
    }
  }

  // Filter out ultra-rare noise columns if there are already >=2 strong columns, unless table is tiny
  let anchors = colAnchors.map((c) => c.center);
  if (anchors.length > 2 && tableLines.length >= 4) {
    const strong = colAnchors.filter((c) => c.count >= 2).map((c) => c.center);
    if (strong.length >= 2) anchors = strong;
  }
  if (anchors.length < 2) return null;

  const rows = [];
  for (let idx = 0; idx < tableLines.length; idx++) {
    const line = tableLines[idx];
    const cells = new Array(anchors.length).fill('');
    for (const seg of line.segments) {
      let bestCol = 0;
      let bestDist = Infinity;
      for (let c = 0; c < anchors.length; c++) {
        const d = Math.abs(seg.x - anchors[c]);
        if (d < bestDist) {
          bestDist = d;
          bestCol = c;
        }
      }
      const txt = escapeMdCell(seg.text);
      cells[bestCol] = cells[bestCol] ? `${cells[bestCol]} ${txt}` : txt;
    }

    // Check if this is a wrapped continuation of the previous table row
    const nonEmptyCount = cells.filter((c) => c.length > 0).length;
    if (
      rows.length > 0 &&
      nonEmptyCount === 1 &&
      line.segments.length === 1 &&
      idx > 0 &&
      line.topY - tableLines[idx - 1].topY < line.fontSize * 1.45
    ) {
      const colIdx = cells.findIndex((c) => c.length > 0);
      if (colIdx > 0 || rows[rows.length - 1][0].length > 0) {
        rows[rows.length - 1][colIdx] = `${rows[rows.length - 1][colIdx]} ${cells[colIdx]}`.trim();
        continue;
      }
    }

    rows.push(cells);
  }

  // Drop completely empty columns
  const keepCols = anchors
    .map((_, c) => rows.some((r) => r[c] && r[c].trim().length > 0))
    .map((keep, idx) => (keep ? idx : -1))
    .filter((idx) => idx !== -1);

  if (keepCols.length < 2 || rows.length < 2) return null;

  const trimmedRows = rows.map((r) => keepCols.map((c) => r[c] || ''));
  const header = trimmedRows[0];
  const sep = keepCols.map(() => '---');
  const body = trimmedRows.slice(1);

  const mdLines = [
    `| ${header.join(' | ')} |`,
    `| ${sep.join(' | ')} |`,
    ...body.map((r) => `| ${r.join(' | ')} |`),
  ];
  return mdLines.join('\n');
}

// Convert a region's scanlines into Markdown (headings, tables, paragraphs, lists)
function renderRegionMarkdown(lines, bodyFontSize) {
  if (!lines.length) return { md: '', tableCount: 0 };

  const blocks = [];
  let tableCount = 0;
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Check if a table starts at `i`
    if (line.segments.length >= 2 && line.fontSize <= bodyFontSize * 1.35) {
      let j = i;
      let multiSegRows = 0;
      while (j < lines.length) {
        const cur = lines[j];
        if (j > i && cur.topY - lines[j - 1].topY > bodyFontSize * 2.4) break;
        if (cur.fontSize > bodyFontSize * 1.35 && cur.segments.length === 1) break;

        if (cur.segments.length >= 2) {
          multiSegRows++;
          j++;
        } else if (
          j > i &&
          j + 1 < lines.length &&
          (lines[j + 1].segments.length >= 2 || (j + 2 < lines.length && lines[j + 2].segments.length >= 2)) &&
          cur.topY - lines[j - 1].topY <= bodyFontSize * 1.6
        ) {
          // Single-line cell wrap inside a table
          j++;
        } else {
          break;
        }
      }

      if (multiSegRows >= 2) {
        const candidateLines = lines.slice(i, j);
        // Check if previous single-segment bold line right above is a table column header or title
        const tableMd = renderTableBlock(candidateLines);
        if (tableMd) {
          tableCount++;
          blocks.push(tableMd);
          i = j;
          continue;
        }
      }
    }

    // Heading detection
    const joinedPlain = line.segments.map((s) => s.text).join(' ').trim();
    const isLargeH3 = line.fontSize >= bodyFontSize * 1.75 && joinedPlain.length < 120;
    const isMedH4 = !isLargeH3 && line.fontSize >= bodyFontSize * 1.32 && joinedPlain.length < 120;
    const isSmallH5 =
      !isLargeH3 &&
      !isMedH4 &&
      line.fontSize >= bodyFontSize * 1.14 &&
      line.segments.every((s) => s.allBold || line.fontSize >= bodyFontSize * 1.18) &&
      joinedPlain.length < 95 &&
      !/[.!?]$/.test(joinedPlain);

    if (isLargeH3 || isMedH4 || isSmallH5) {
      const level = isLargeH3 ? '###' : isMedH4 ? '####' : '#####';
      // Merge consecutive wrapped heading lines of the exact same font size
      let headingText = joinedPlain;
      let k = i + 1;
      while (
        k < lines.length &&
        Math.abs(lines[k].fontSize - line.fontSize) <= 0.6 &&
        lines[k].topY - lines[k - 1].topY <= line.fontSize * 1.45 &&
        lines[k].segments.length === 1
      ) {
        headingText += ' ' + lines[k].segments[0].text;
        k++;
      }
      blocks.push(`${level} ${headingText.replace(/\s+/g, ' ').trim()}`);
      i = k;
      continue;
    }

    // Prose / list paragraph accumulation
    const paraLines = [];
    let k = i;
    while (k < lines.length) {
      const cur = lines[k];
      if (k > i) {
        const prev = lines[k - 1];
        const dy = cur.topY - prev.topY;
        const curPlain = cur.segments.map((s) => s.text).join(' ').trim();

        // Stop if next line starts a table
        if (
          cur.segments.length >= 2 &&
          k + 1 < lines.length &&
          lines[k + 1].segments.length >= 2 &&
          lines[k + 1].topY - cur.topY <= bodyFontSize * 2.2
        ) {
          break;
        }
        // Stop if next line is a heading
        if (cur.fontSize >= bodyFontSize * 1.14 && curPlain.length < 95 && !/[.!?]$/.test(curPlain)) {
          if (cur.fontSize >= bodyFontSize * 1.32 || cur.segments.every((s) => s.allBold)) {
            break;
          }
        }
        // Stop on paragraph vertical gap
        if (dy > Math.max(prev.fontSize, cur.fontSize) * 1.55) {
          break;
        }
        // Stop if new bullet item
        if (/^[•▪◦‣\-–*]\s+/.test(curPlain)) {
          break;
        }
        // Stop if line begins with a bold feature header like "**Ability Score Increase.**" and previous line ended a sentence
        const prevPlain = prev.segments.map((s) => s.text).join(' ').trim();
        const firstRun = cur.segments[0]?.runs?.find((r) => r.str.trim().length > 0);
        if (firstRun?.isBold && /[.!?:"]$/.test(prevPlain) && /^[A-Z0-9]/.test(curPlain)) {
          break;
        }
      }

      const formattedLine = cur.segments.map((s) => formatSegmentMarkdown(s, false)).join(' ');
      paraLines.push(formattedLine);
      k++;
    }

    // Join paragraph lines cleanly (de-hyphenating end-of-line word wraps)
    let para = '';
    for (const pl of paraLines) {
      if (!para) {
        para = pl;
      } else if (/[a-z]-\*?\*?$/.test(para) && /^[a-z]/.test(pl.replace(/^\*+/, ''))) {
        para = para.replace(/(-)(\*?\*?)$/, '$2') + pl;
      } else {
        para += ' ' + pl;
      }
    }
    para = para
      .replace(/\*\*\s+\*\*/g, ' ')
      .replace(/\*\s+\*/g, ' ')
      .replace(/^[•▪◦‣]\s*/, '- ')
      .trim();

    if (para) blocks.push(para);
    i = k;
  }

  return { md: blocks.join('\n\n'), tableCount };
}

// Extract interactive form fields per page and match them to nearby static labels
async function extractPageFormFields(page, pageNum, pageHeight, rawTextItems) {
  const annotations = await page.getAnnotations({ intent: 'display' });
  const fields = [];

  for (const ann of annotations) {
    if (ann.subtype !== 'Widget') continue;
    const rect = ann.rect || [0, 0, 0, 0];
    const x1 = rect[0];
    const y1 = rect[1];
    const x2 = rect[2];
    const y2 = rect[3];
    const topY = pageHeight - Math.max(y1, y2);
    const bottomY = pageHeight - Math.min(y1, y2);
    const width = Math.abs(x2 - x1);
    const height = Math.abs(y2 - y1);

    // Find closest text label on the page (below, above, or to the right/left)
    let bestLabel = '';
    let bestScore = Infinity;
    const cx = (x1 + x2) / 2;
    const cy = (topY + bottomY) / 2;

    for (const t of rawTextItems) {
      const txt = t.str.trim();
      if (!txt || txt.length < 2) continue;
      const tcx = (t.x + t.xEnd) / 2;
      const tcy = t.topY;
      const dx = Math.abs(cx - tcx);
      const dy = Math.abs(cy - tcy);
      // Weight vertical proximity strongly for labels directly below/above or beside checkboxes
      const dist = Math.hypot(dx * 0.65, dy);
      if (dist < 85 && dist < bestScore) {
        bestScore = dist;
        bestLabel = txt;
      }
    }

    let fieldKind = ann.fieldType || 'Unknown';
    if (ann.fieldType === 'Tx') fieldKind = ann.multiLine ? 'Multiline Text' : 'Text';
    else if (ann.fieldType === 'Btn') {
      if (ann.checkBox) fieldKind = 'Checkbox';
      else if (ann.radioButton) fieldKind = 'Radio';
      else fieldKind = 'Button';
    } else if (ann.fieldType === 'Ch') {
      fieldKind = ann.combo ? 'Dropdown (Combo)' : 'List Choice';
    }

    const flags = [];
    if (ann.readOnly) flags.push('readOnly');
    if (ann.required) flags.push('required');
    if (ann.maxLen) flags.push(`maxLen=${ann.maxLen}`);
    if (Array.isArray(ann.options) && ann.options.length > 0) {
      flags.push(`options=${ann.options.map((o) => o.displayValue || o.exportValue).join('/')}`);
    }

    fields.push({
      pageNum,
      name: cleanText(ann.fieldName || ann.id || '(unnamed)'),
      type: fieldKind,
      x: Math.round(x1),
      y: Math.round(topY),
      w: Math.round(width),
      h: Math.round(height),
      value: cleanText(ann.fieldValue ?? ann.buttonValue ?? ''),
      tooltip: cleanText(ann.alternativeText || ''),
      nearbyLabel: bestLabel,
      flags: flags.join(', '),
    });
  }

  fields.sort((a, b) => (Math.abs(a.y - b.y) <= 8 ? a.x - b.x : a.y - b.y));
  return fields;
}

// Compute median body font size across sample pages
function computeMedianFontSize(allItems) {
  const weighted = [];
  for (const it of allItems) {
    const len = it.str.trim().length;
    if (len >= 3 && it.fontSize >= 6 && it.fontSize <= 16) {
      for (let k = 0; k < Math.min(len, 25); k++) {
        weighted.push(it.fontSize);
      }
    }
  }
  if (!weighted.length) return 9.5;
  weighted.sort((a, b) => a - b);
  return weighted[Math.floor(weighted.length / 2)];
}

async function extractPdfToMarkdown(pdfPath, outPath) {
  const startedAt = Date.now();
  const stat = fs.statSync(pdfPath);
  const relSource = path.relative(ROOT_DIR, pdfPath).replace(/\\/g, '/');

  const rawBuffer = fs.readFileSync(pdfPath);
  const data = new Uint8Array(rawBuffer.buffer, rawBuffer.byteOffset, rawBuffer.byteLength);

  const loadingTask = pdfjsLib.getDocument({
    data,
    cMapUrl: CMAP_URL,
    cMapPacked: true,
    standardFontDataUrl: STANDARD_FONTS_URL,
    disableFontFace: true,
    isEvalSupported: false,
    useSystemFonts: false,
    verbosity: pdfjsLib.VerbosityLevel.ERRORS,
  });

  const pdfDoc = await loadingTask.promise;
  const numPages = pdfDoc.numPages;

  // Document metadata & outline
  let metaInfo = {};
  try {
    const meta = await pdfDoc.getMetadata();
    metaInfo = meta?.info || {};
  } catch {
    // ignore
  }

  let outline = [];
  try {
    const rawOutline = await pdfDoc.getOutline();
    outline = await extractOutline(pdfDoc, rawOutline);
  } catch {
    // ignore
  }

  // First pass on up to 15 distributed pages to estimate canonical body font size
  const sampleItems = [];
  const step = Math.max(1, Math.floor(numPages / 15));
  for (let p = 1; p <= numPages; p += step) {
    const page = await pdfDoc.getPage(p);
    const vp = page.getViewport({ scale: 1.0 });
    const tc = await page.getTextContent();
    sampleItems.push(...extractPagePositionedItems(tc, tc.styles, vp.height, vp.width));
    page.cleanup();
  }
  const bodyFontSize = computeMedianFontSize(sampleItems);

  const allFormFields = [];
  const pageSections = [];
  let totalTables = 0;

  for (let p = 1; p <= numPages; p++) {
    const page = await pdfDoc.getPage(p);
    const vp = page.getViewport({ scale: 1.0 });
    const tc = await page.getTextContent();
    const rawItems = extractPagePositionedItems(tc, tc.styles, vp.height, vp.width);
    const pageFields = await extractPageFormFields(page, p, vp.height, rawItems);
    allFormFields.push(...pageFields);

    const cleanedItems = mergeDropCaps(rawItems, bodyFontSize);
    const scanlines = buildScanlines(cleanedItems);
    const regions = partitionPageRegions(scanlines, vp.width, bodyFontSize);

    const regionTexts = [];
    for (const reg of regions) {
      const { md, tableCount } = renderRegionMarkdown(reg.lines, bodyFontSize);
      totalTables += tableCount;
      if (md.trim()) regionTexts.push(md.trim());
    }

    let pageMd = `## Page ${p}\n\n`;
    if (regionTexts.length > 0) {
      pageMd += regionTexts.join('\n\n');
    } else if (pageFields.length === 0) {
      pageMd += `*(No extractable text on this page — artwork / divider page)*`;
    }

    if (pageFields.length > 0) {
      pageMd += `\n\n### Page ${p} Form Fields (${pageFields.length})\n\n`;
      pageMd += `| Field Name | Type | Position (x, y, w, h) | Nearby Label | Default / Value | Constraints / Tooltip |\n`;
      pageMd += `| --- | --- | --- | --- | --- | --- |\n`;
      for (const f of pageFields) {
        const pos = `(${f.x}, ${f.y}, ${f.w}×${f.h})`;
        const constraints = [f.flags, f.tooltip].filter(Boolean).join('; ');
        pageMd += `| \`${escapeMdCell(f.name)}\` | ${escapeMdCell(f.type)} | ${pos} | ${escapeMdCell(f.nearbyLabel)} | ${escapeMdCell(f.value)} | ${escapeMdCell(constraints)} |\n`;
      }
    }

    pageSections.push(pageMd);
    page.cleanup();
  }

  await pdfDoc.cleanup();
  if (typeof loadingTask.destroy === 'function') {
    await loadingTask.destroy();
  }

  // Assemble full Markdown file
  const headerLines = [
    `# ${path.basename(pdfPath, '.pdf')}`,
    '',
    `- **Source PDF:** \`${relSource}\``,
    `- **Source Size:** ${formatBytes(stat.size)} (${stat.size.toLocaleString('en-US')} bytes)`,
    `- **Pages:** ${numPages}`,
    `- **Detected Body Font Size:** ${bodyFontSize.toFixed(2)} pt`,
    `- **Extracted Tables:** ${totalTables}`,
    `- **Interactive Form Fields:** ${allFormFields.length}`,
  ];
  if (metaInfo.Title) headerLines.push(`- **PDF Title Metadata:** ${cleanText(metaInfo.Title)}`);
  if (metaInfo.Author) headerLines.push(`- **PDF Author Metadata:** ${cleanText(metaInfo.Author)}`);
  headerLines.push('');

  if (outline.length > 0) {
    headerLines.push('## Document Outline (Bookmarks)', '');
    for (const item of outline) {
      const indent = '  '.repeat(Math.min(item.depth, 5));
      const pg = item.pageNum ? ` *(p. ${item.pageNum})*` : '';
      headerLines.push(`${indent}- ${item.title}${pg}`);
    }
    headerLines.push('');
  }

  if (allFormFields.length > 0) {
    const byType = {};
    for (const f of allFormFields) byType[f.type] = (byType[f.type] || 0) + 1;
    const summaryStr = Object.entries(byType)
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ');
    headerLines.push('## Form Fields Summary', '', `- **Total Fields:** ${allFormFields.length} (${summaryStr})`, '');
  }

  headerLines.push('---', '', pageSections.join('\n\n---\n\n'), '');

  const finalMarkdown = headerLines.join('\n');
  fs.writeFileSync(outPath, finalMarkdown, 'utf8');

  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
  const outBytes = fs.statSync(outPath).size;
  return {
    relSource,
    outFile: path.relative(ROOT_DIR, outPath).replace(/\\/g, '/'),
    numPages,
    totalTables,
    formFields: allFormFields.length,
    outBytes,
    elapsedSec,
  };
}

// Lightweight .docx (OOXML zip) text + table extractor using built-in Node zlib
function extractDocxToMarkdown(docxPath, outPath) {
  const stat = fs.statSync(docxPath);
  const relSource = path.relative(ROOT_DIR, docxPath).replace(/\\/g, '/');
  const buf = fs.readFileSync(docxPath);

  // Locate End of Central Directory (EOCD)
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= 0 && i >= buf.length - 65558; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) throw new Error(`Invalid ZIP/DOCX file: ${docxPath}`);

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);

  let xmlContent = '';
  let ptr = cdOffset;
  for (let e = 0; e < totalEntries; e++) {
    if (buf.readUInt32LE(ptr) !== 0x02014b50) break;
    const compression = buf.readUInt16LE(ptr + 10);
    const compSize = buf.readUInt32LE(ptr + 20);
    const nameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const localHeaderOffset = buf.readUInt32LE(ptr + 42);
    const fileName = buf.subarray(ptr + 46, ptr + 46 + nameLen).toString('utf8');

    if (fileName === 'word/document.xml') {
      const lNameLen = buf.readUInt16LE(localHeaderOffset + 26);
      const lExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
      const compData = buf.subarray(dataStart, dataStart + compSize);
      const rawXml = compression === 8 ? zlib.inflateRawSync(compData) : compData;
      xmlContent = rawXml.toString('utf8');
      break;
    }
    ptr += 46 + nameLen + extraLen + commentLen;
  }

  const decodeXml = (s) =>
    s
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'");

  const extractParaText = (pXml) => {
    const styleMatch = pXml.match(/<w:pStyle\s+w:val="([^"]+)"/);
    const style = styleMatch ? styleMatch[1].toLowerCase() : '';
    const isList = /<w:numPr>/.test(pXml);
    const texts = [];
    for (const m of pXml.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br\/>/g)) {
      if (m[0] === '<w:tab/>') texts.push('\t');
      else if (m[0] === '<w:br/>') texts.push('\n');
      else texts.push(decodeXml(m[1]));
    }
    const line = cleanText(texts.join('')).trim();
    if (!line) return '';
    if (style.includes('heading1') || style === 'title') return `## ${line}`;
    if (style.includes('heading2')) return `### ${line}`;
    if (style.includes('heading3')) return `#### ${line}`;
    if (isList) return `- ${line}`;
    return line;
  };

  // Walk top-level tables and paragraphs in document order
  const blocks = [];
  let tableCount = 0;
  const tokenRegex = /<w:tbl(?:\s[^>]*)?>[\s\S]*?<\/w:tbl>|<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g;
  for (const match of xmlContent.matchAll(tokenRegex)) {
    const chunk = match[0];
    if (chunk.startsWith('<w:tbl')) {
      const rows = [];
      for (const tr of chunk.matchAll(/<w:tr(?:\s[^>]*)?>[\s\S]*?<\/w:tr>/g)) {
        const cells = [];
        for (const tc of tr[0].matchAll(/<w:tc(?:\s[^>]*)?>[\s\S]*?<\/w:tc>/g)) {
          const cellParas = [];
          for (const p of tc[0].matchAll(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g)) {
            const pt = extractParaText(p[0]).replace(/^#+\s+/, '').replace(/^-\s+/, '');
            if (pt) cellParas.push(pt);
          }
          cells.push(escapeMdCell(cellParas.join(' / ')));
        }
        if (cells.length) rows.push(cells);
      }
      if (rows.length) {
        const colCount = Math.max(...rows.map((r) => r.length));
        const norm = rows.map((r) => {
          const copy = [...r];
          while (copy.length < colCount) copy.push('');
          return copy;
        });
        const mdTbl = [
          `| ${norm[0].join(' | ')} |`,
          `| ${new Array(colCount).fill('---').join(' | ')} |`,
          ...norm.slice(1).map((r) => `| ${r.join(' | ')} |`),
        ].join('\n');
        blocks.push(mdTbl);
        tableCount++;
      }
    } else {
      const pt = extractParaText(chunk);
      if (pt) blocks.push(pt);
    }
  }

  const md = [
    `# ${path.basename(docxPath, '.docx')}`,
    '',
    `- **Source DOCX:** \`${relSource}\``,
    `- **Source Size:** ${formatBytes(stat.size)} (${stat.size.toLocaleString('en-US')} bytes)`,
    `- **Extracted Tables:** ${tableCount}`,
    '',
    '---',
    '',
    blocks.join('\n\n'),
    '',
  ].join('\n');

  fs.writeFileSync(outPath, md, 'utf8');
  return {
    relSource,
    outFile: path.relative(ROOT_DIR, outPath).replace(/\\/g, '/'),
    numPages: 1,
    totalTables: tableCount,
    formFields: 0,
    outBytes: fs.statSync(outPath).size,
    elapsedSec: '0.1',
  };
}

async function main() {
  fs.mkdirSync(EXTRACTED_DIR, { recursive: true });

  const handbookFiles = walkFiles(HANDBOOKS_DIR).sort((a, b) => a.localeCompare(b));
  const pdfTargets = [];
  const docxTargets = [];

  if (fs.existsSync(BLANK_SHEET_PDF)) {
    pdfTargets.push(BLANK_SHEET_PDF);
  }
  for (const f of handbookFiles) {
    const ext = path.extname(f).toLowerCase();
    if (ext === '.pdf') pdfTargets.push(f);
    else if (ext === '.docx') docxTargets.push(f);
  }

  console.log(`Found ${pdfTargets.length} PDF files and ${docxTargets.length} DOCX files to extract.`);

  const summary = [];
  for (const pdfPath of pdfTargets) {
    const baseName = path.basename(pdfPath, path.extname(pdfPath));
    const outPath = path.join(EXTRACTED_DIR, `${baseName}.md`);
    process.stdout.write(`Extracting PDF: ${path.relative(ROOT_DIR, pdfPath)} ... `);
    const res = await extractPdfToMarkdown(pdfPath, outPath);
    console.log(
      `done in ${res.elapsedSec}s (${res.numPages} pages, ${res.totalTables} tables, ${res.formFields} fields -> ${formatBytes(res.outBytes)})`
    );
    summary.push(res);
  }

  for (const docxPath of docxTargets) {
    const baseName = path.basename(docxPath, path.extname(docxPath));
    const outPath = path.join(EXTRACTED_DIR, `${baseName}.md`);
    process.stdout.write(`Extracting DOCX: ${path.relative(ROOT_DIR, docxPath)} ... `);
    const res = extractDocxToMarkdown(docxPath, outPath);
    console.log(`done (${res.totalTables} tables -> ${formatBytes(res.outBytes)})`);
    summary.push(res);
  }

  console.log('\n=== EXTRACTION COMPLETE ===');
  for (const s of summary) {
    console.log(`${s.outFile} | ${s.numPages} pages | ${s.totalTables} tables | ${s.formFields} fields | ${formatBytes(s.outBytes)}`);
  }
}

main().catch((err) => {
  console.error('Extraction failed:', err);
  process.exit(1);
});
