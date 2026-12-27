/** Writes the CV of core/cv.js as a real Word file (.docx) on A4, without any library. All text stays editable. */
import { PART, xml, zip } from './zip.js';

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PKG = 'http://schemas.openxmlformats.org/package/2006';
const DRAW = 'http://schemas.openxmlformats.org/drawingml/2006', TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml';
const WIDTH = 9638, PHOTO = 1984, PW = 35 * 36000, PH = 45 * 36000; // text width and photo column in twentieths of a point; the photo is 35 x 45 mm, in EMU

/** Line breaks in a text stay line breaks. */
const run = (text) => `<w:r>${String(text).split(/\r?\n/).map((t) => `<w:t xml:space="preserve">${xml(t)}</w:t>`).join('<w:br/>')}</w:r>`;
const p = (style, content) => `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr>${content}</w:p>`;
const para = (style, text) => p(style, run(text));

const picture = `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${PW}" cy="${PH}"/><wp:docPr id="1" name="Photo" descr="Photo"/><a:graphic xmlns:a="${DRAW}/main"><a:graphicData uri="${DRAW}/picture"><pic:pic xmlns:pic="${DRAW}/picture"><pic:nvPicPr><pic:cNvPr id="1" name="photo.jpg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${PW}" cy="${PH}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
const cell = (width, content) => `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/></w:tcPr>${content}</w:tc>`;

function body(cv, photo) {
  const head = [para('Title', cv.name), cv.title && para('Subtitle', cv.title), cv.contact.length && para('Contact', cv.contact.join('  |  '))].filter(Boolean).join('');
  const top = photo ? `<w:tbl><w:tblPr><w:tblW w:w="${WIDTH}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="${WIDTH - PHOTO - 300}"/><w:gridCol w:w="${PHOTO + 300}"/></w:tblGrid><w:tr>${cell(WIDTH - PHOTO - 300, head)}${cell(PHOTO + 300, p('Photo', picture))}</w:tr></w:tbl>` : head;
  return top + cv.sections.map((s) => [
    para('Heading1', s.title), ...s.text.map((t) => para('Normal', t)),
    ...s.items.map((i) => p('Entry', `${run(i.title)}${i.when ? `<w:r><w:rPr><w:b w:val="0"/>${GREY}${size(19)}</w:rPr><w:tab/><w:t xml:space="preserve">${xml(i.when)}</w:t></w:r>` : ''}`) + i.lines.map((l) => para('Line', l)).join('')),
  ].join('')).join('');
}

const style = (id, name, ppr, rpr, more = '') => `<w:style w:type="paragraph" w:styleId="${id}"${more}><w:name w:val="${name}"/>${id === 'Normal' ? '' : '<w:basedOn w:val="Normal"/>'}<w:qFormat/><w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`;
const space = (before, after) => `<w:spacing w:before="${before}" w:after="${after}"/>`, size = (n) => `<w:sz w:val="${n}"/><w:szCs w:val="${n}"/>`, NAVY = '<w:color w:val="142D50"/>', GREY = '<w:color w:val="4A5A70"/>';
const STYLES = `${PART}<w:styles xmlns:w="${W}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Nirmala UI"/>${size(21)}<w:lang w:val="en-GB" w:bidi="bn-BD"/></w:rPr></w:rPrDefault></w:docDefaults>
${style('Normal', 'Normal', '<w:spacing w:after="80" w:line="264" w:lineRule="auto"/>', '', ' w:default="1"')}
${style('Title', 'Title', space(0, 40), `<w:b/>${NAVY}${size(44)}`)}
${style('Subtitle', 'Subtitle', space(0, 60), size(24))}
${style('Contact', 'Contact', space(0, 80), GREY + size(19))}
${style('Photo', 'Photo', `${space(0, 0)}<w:jc w:val="right"/>`, '')}
${style('Heading1', 'heading 1', `<w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="2" w:color="142D50"/></w:pBdr>${space(260, 100)}<w:outlineLvl w:val="0"/>`, `<w:b/>${NAVY}${size(26)}`)}
${style('Entry', 'Entry', `<w:keepNext/><w:tabs><w:tab w:val="right" w:pos="${WIDTH}"/></w:tabs>${space(100, 0)}`, '<w:b/>')}
${style('Line', 'Line', `<w:keepLines/>${space(0, 0)}`, '')}
</w:styles>`;

/** `photo` holds the bytes of a JPEG in passport shape, or null. */
export function buildCvDocx(cv, photo = null) {
  const rels = (list) => `${PART}<Relationships xmlns="${PKG}/relationships">${list.map(([id, type, target]) => `<Relationship Id="${id}" Type="${type}" Target="${target}"/>`).join('')}</Relationships>`;
  return zip([
    ['[Content_Types].xml', `${PART}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="${TYPE}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${TYPE}.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
    ['_rels/.rels', rels([['rId1', `${REL}/officeDocument`, 'word/document.xml'], ['rId2', `${PKG}/relationships/metadata/core-properties`, 'docProps/core.xml']])],
    ['docProps/core.xml', `${PART}<cp:coreProperties xmlns:cp="${PKG}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xml(`CV of ${cv.name}`)}</dc:title></cp:coreProperties>`],
    ['word/_rels/document.xml.rels', rels([['rId1', `${REL}/styles`, 'styles.xml'], ...(photo ? [['rId2', `${REL}/image`, 'media/photo.jpg']] : [])])],
    ['word/styles.xml', STYLES],
    ['word/document.xml', `${PART}<w:document xmlns:w="${W}" xmlns:r="${REL}" xmlns:wp="${DRAW}/wordprocessingDrawing"><w:body>${body(cv, photo)}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="600" w:footer="600" w:gutter="0"/></w:sectPr></w:body></w:document>`],
    ...(photo ? [['word/media/photo.jpg', photo]] : []),
  ], `${TYPE}.document`);
}
