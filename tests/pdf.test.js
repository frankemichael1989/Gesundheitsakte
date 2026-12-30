import test from 'node:test'; import assert from 'node:assert/strict';
import * as lib from 'pdf-lib';
import { clean, imagesPdf, stampPdf, docPdf } from '../js/core/pdf.js';

const person = { first: 'Łukasz 😀', last: 'Müller', birth: '1980-02-03' };
const JPEG = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/4gHYSUNDX1BST0ZJTEUAAQEAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADb/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/2wBDAQMDAwQDBAgEBAgQCwkLEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBD/wAARCAAMAAgDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AKpgA//Z', 'base64');
const pages = async bytes => (await lib.PDFDocument.load(bytes)).getPageCount();

test('Zeichen, die das PDF nicht kennt, werfen nicht', () => {
  assert.equal(clean('Łukasz Müller €'), 'Lukasz Müller €');
  assert.equal(clean('Dvořák 😀'), 'Dvorák ?');
});
test('mehrere Fotos ergeben einen Brief', async () => {
  assert.equal(await pages(await imagesPdf(lib, person, [JPEG, JPEG, JPEG])), 3);
});
test('importiertes PDF behält seine Seiten', async () => {
  const src = await lib.PDFDocument.create(); src.addPage().drawText('a'); src.addPage().drawText('b');
  assert.equal(await pages(await stampPdf(lib, person, await src.save())), 2);
});
test('langes Dokument bricht auf Folgeseiten um', async () => {
  const blocks = [{ heading: 'Medikamente' }, ...Array.from({ length: 120 }, (_, i) => ({ row: ['Präparat ' + i, '1-0-1-0', 'sehr langer Hinweis '.repeat(6)], widths: [3, 2, 5] }))];
  assert.ok(await pages(await docPdf(lib, person, 'Medikationsplan', blocks)) >= 3);
});
