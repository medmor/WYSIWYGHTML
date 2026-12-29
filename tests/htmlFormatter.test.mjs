import assert from 'node:assert/strict';
import { parseIncomingHtml, cleanHtml, formatSaveHtml } from '../src/htmlFormatter.js';
import { isValidImageUrl, computeImageStyle, parseImageWidth, parseImageAlign } from '../src/editor/resizableImage.js';
import { mapTextRangeToPm } from '../src/grammalectePlugin.js';
import { computePageBreaks } from '../src/editor/paginationExtension.js';

let passed = 0;

function test(name, fn) {
	fn();
	passed += 1;
	console.log(`  PASS: ${name}`);
}

console.log('Running HTML Formatter & Migration Verification Tests...');

test('empty TipTap paragraph normalizes to empty string', () => {
	assert.equal(formatSaveHtml('<p></p>'), '');
	assert.equal(formatSaveHtml('<p><br class="ProseMirror-trailingBreak"></p>'), '');
	assert.equal(formatSaveHtml('   '), '');
});

test('pretty-prints multi-line semantic HTML with 2-space indent and preserves sub/sup', () => {
	const raw = '<h2>La photosynthèse</h2><p>Réaction : 6 CO<sub>2</sub> + 6 H<sub>2</sub>O → C<sub>6</sub>H<sub>12</sub>O<sub>6</sub> + 6 O<sub>2</sub> (10<sup>-3</sup> mol).</p>';
	const out = formatSaveHtml(raw);
	assert.ok(out.includes('\n'), 'output should be multi-line');
	assert.ok(out.includes('<h2>La photosynthèse</h2>\n<p>'), 'block elements on separate lines');
	assert.ok(out.includes('CO<sub>2</sub>'), 'preserves <sub>');
	assert.ok(out.includes('10<sup>-3</sup>'), 'preserves <sup>');
	assert.ok(out.endsWith('\n'), 'ends with trailing newline');
});

test('preserves merged-cell tables (colspan/rowspan) and strips colwidth', () => {
	const raw = '<table><tbody><tr><th colspan="2" colwidth="120,120"><p>Organites</p></th></tr><tr><td rowspan="2" colwidth="120"><p>Cellule végétale</p></td><td colwidth="120"><p>Chloroplaste</p></td></tr><tr><td><p>Paroi</p></td></tr></tbody></table>';
	const out = formatSaveHtml(raw);
	assert.ok(out.includes('colspan="2"'), 'preserves colspan');
	assert.ok(out.includes('rowspan="2"'), 'preserves rowspan');
	assert.ok(!out.includes('colwidth'), 'strips TipTap colwidth attribute');
	assert.ok(out.includes('  <tbody>\n    <tr>\n      <th colspan="2">'), '2-space indentation for table hierarchy');
});

test('strips legacy CKEditor & editor-internal attributes and classes', () => {
	const dirty = '<ul class="ck-list"><li data-list-item-id="e1234"><p class="ProseMirror-focused"><span class="grammalecte-error grammalecte-spelling-error" data-error-id="g-1">cellule</span></p></li></ul>';
	const cleaned = cleanHtml(dirty);
	assert.ok(!cleaned.includes('data-list-item-id'), 'strips data-list-item-id');
	assert.ok(!cleaned.includes('ck-list'), 'strips ck-* classes');
	assert.ok(!cleaned.includes('ProseMirror-focused'), 'strips ProseMirror-* classes');
	assert.ok(!cleaned.includes('grammalecte-'), 'strips grammalecte-* classes');
	assert.ok(!cleaned.includes('data-error-id'), 'strips data-error-id');
});

test('parses and preserves top-level RTL wrapper without double-wrapping', () => {
	const rtlDoc = '<div dir="rtl" lang="ar">\n  <h2>الخلية الحيوانية</h2>\n  <p>محتوى الدرس</p>\n</div>';
	const parsed = parseIncomingHtml(rtlDoc);
	assert.equal(parsed.isRtl, true);
	assert.equal(parsed.lang, 'ar');
	assert.ok(parsed.html.startsWith('<h2>الخلية الحيوانية</h2>'));

	const saved = formatSaveHtml(parsed.html, { isRtl: true, lang: 'ar' });
	assert.ok(saved.startsWith('<div dir="rtl" lang="ar">\n'), 'wraps RTL doc cleanly');
	assert.equal((saved.match(/dir="rtl"/g) || []).length, 1, 'no double RTL wrapping');
	assert.ok(saved.trimEnd().endsWith('</div>'));
});

test('does not mistakenly unwrap partial div dir=rtl followed by sibling blocks', () => {
	const mixed = '<div dir="rtl"><p>Arabic</p></div><p>French</p>';
	const parsed = parseIncomingHtml(mixed);
	assert.equal(parsed.isRtl, false);
	assert.equal(parsed.html, mixed);
});

test('URL-only image validator allows http/https and rejects base64/local paths', () => {
	assert.equal(isValidImageUrl('https://svt20.com/images/cellule.png'), true);
	assert.equal(isValidImageUrl('http://localhost:8080/img.jpg'), true);
	assert.equal(isValidImageUrl('data:image/png;base64,iVBORw0KGgo='), false);
	assert.equal(isValidImageUrl('C:\\Users\\test\\image.png'), false);
	assert.equal(isValidImageUrl('/local/image.png'), false);
	assert.equal(isValidImageUrl(''), false);
});

test('Image style serializer produces clean inline CSS for width & alignment', () => {
	assert.equal(computeImageStyle({ width: null, align: null }), null);
	assert.equal(computeImageStyle({ width: '50%', align: null }), 'width: 50%;');
	assert.equal(
		computeImageStyle({ width: '50%', align: 'center' }),
		'width: 50%; display: block; margin-left: auto; margin-right: auto;'
	);
	assert.equal(
		computeImageStyle({ width: '75%', align: 'left' }),
		'width: 75%; display: block; margin-left: 0; margin-right: auto;'
	);
	assert.equal(
		computeImageStyle({ width: null, align: 'right' }),
		'display: block; margin-left: auto; margin-right: 0;'
	);
});

test('Image parser preserves legacy CKEditor <figure style="width: 50%"> over natural pixel width', () => {
	assert.equal(
		parseImageWidth({ styleWidth: '', figureStyleWidth: '50%', attrWidth: '800' }),
		'50%'
	);
	assert.equal(
		parseImageWidth({ styleWidth: '60%', figureStyleWidth: '50%', attrWidth: '800' }),
		'60%'
	);
	assert.equal(
		parseImageWidth({ styleWidth: '', figureStyleWidth: '', attrWidth: '420' }),
		'420px'
	);
	assert.equal(parseImageAlign({ marginLeft: 'auto', marginRight: 'auto' }), 'center');
	assert.equal(parseImageAlign({ marginLeft: '0', marginRight: 'auto' }), 'left');
	assert.equal(parseImageAlign({ marginLeft: 'auto', marginRight: '0px' }), 'right');
});

test('Grammalecte text offset mapper maps across inline marks cleanly', () => {
	// Simulates paragraph: "Les " (0..4, pm 1..5) + <strong>"cellule"</strong> (4..11, pm 5..12) + " verte" (11..17, pm 12..18)
	const segments = [
		{ textStart: 0, textEnd: 4, pmStart: 1 },
		{ textStart: 4, textEnd: 11, pmStart: 5 },
		{ textStart: 11, textEnd: 17, pmStart: 12 }
	];
	assert.deepEqual(mapTextRangeToPm(segments, 4, 11), { from: 5, to: 12 });
	assert.deepEqual(mapTextRangeToPm(segments, 0, 11), { from: 1, to: 12 });
	assert.equal(mapTextRangeToPm(segments, 20, 25), null);
});

test('Pagination computes margin-aware page breaks with remaining-space spacer', () => {
	const blocks = [
		{ pos: 0, height: 600, marginTop: 0, marginBottom: 10 },
		{ pos: 10, height: 350, marginTop: 10, marginBottom: 10 },
		{ pos: 20, height: 200, marginTop: 10, marginBottom: 10 }
	];
	// Usable height = 1000px: block 0 (600) + gap (10) + block 1 (350) = 960 <= 1000; block 2 overflows!
	const res = computePageBreaks(blocks, 1000);
	assert.equal(res.pageCount, 2);
	assert.equal(res.breaks.length, 1);
	assert.deepEqual(res.breaks[0], { pos: 20, spacerPx: 40, pageFrom: 1, pageTo: 2 });
});

test('Pagination avoids orphan headings by pushing heading to next page with following block', () => {
	const blocks = [
		{ pos: 0, height: 900, marginTop: 0, marginBottom: 10 },
		{ pos: 10, height: 40, marginTop: 10, marginBottom: 10, isHeading: true },
		{ pos: 20, height: 120, marginTop: 10, marginBottom: 10 }
	];
	const res = computePageBreaks(blocks, 1000);
	assert.equal(res.pageCount, 2);
	assert.equal(res.breaks.length, 1);
	// Break should be BEFORE the heading (pos: 10), not after it!
	assert.equal(res.breaks[0].pos, 10);
});

test('Pagination handles giant >1-page tables with interior break offsets', () => {
	const blocks = [
		{ pos: 0, height: 300, marginTop: 0, marginBottom: 10 },
		{ pos: 10, height: 1600, marginTop: 10, marginBottom: 10 },
		{ pos: 20, height: 200, marginTop: 10, marginBottom: 10 }
	];
	const res = computePageBreaks(blocks, 1000);
	assert.equal(res.pageCount, 3);
	assert.equal(res.internalBreaks.length, 1);
	assert.equal(res.internalBreaks[0].pos, 10);
	assert.equal(res.internalBreaks[0].pageNumber, 2);
	assert.equal(res.breaks.length, 1);
	assert.equal(res.breaks[0].pos, 20);
	assert.equal(res.breaks[0].pageFrom, 2);
	assert.equal(res.breaks[0].pageTo, 3);
});

console.log(`\nAll ${passed} tests passed!`);
