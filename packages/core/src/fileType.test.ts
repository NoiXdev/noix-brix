import { describe, expect, it } from 'vitest';
import { displayFileName, fileIsImage, fileTypeLabel } from './fileType';

describe('fileTypeLabel', () => {
    it("takes the name's extension in capitals first", () => {
        expect(fileTypeLabel('quote-job-1042.pdf')).toBe('PDF');
        expect(fileTypeLabel('rear-hub-crack.jpg', 'image/jpeg')).toBe('JPG');
        expect(fileTypeLabel('notes.txt', 'text/plain')).toBe('TXT');
        expect(fileTypeLabel('bell.mp3', 'audio/mpeg')).toBe('MP3');
        expect(fileTypeLabel('wheel.svg', 'image/svg+xml')).toBe('SVG');
        expect(fileTypeLabel('parts.xlsx', 'application/vnd.ms-excel.sheet')).toBe('XLSX');
    });

    it('falls back to the MIME subtype when the name gives no short word', () => {
        expect(fileTypeLabel(undefined, 'application/pdf')).toBe('PDF');
        expect(fileTypeLabel('scan', 'image/jpeg')).toBe('JPEG');
    });

    it('says nothing when neither gives a short word', () => {
        expect(fileTypeLabel()).toBeNull();
        expect(fileTypeLabel('notes')).toBeNull();
        expect(fileTypeLabel('.hidden')).toBeNull();
        expect(fileTypeLabel('a.verylongext', 'application/octet-stream')).toBeNull();
    });
});

describe('fileIsImage', () => {
    it('reads the MIME type first', () => {
        expect(fileIsImage('x.pdf', 'image/png')).toBe(true);
        expect(fileIsImage('x.jpg', 'application/pdf')).toBe(false);
    });

    it("reads the name's extension when there is no type", () => {
        expect(fileIsImage('rear-hub-crack.JPG')).toBe(true);
        expect(fileIsImage('quote-job-1042.pdf')).toBe(false);
    });

    it('says nothing when nothing says what the file is', () => {
        expect(fileIsImage()).toBeNull();
        expect(fileIsImage('notes')).toBeNull();
        expect(fileIsImage(undefined, '')).toBeNull();
    });
});

describe('displayFileName', () => {
    it('drops the controls that reorder text, so the extension shows where it is', () => {
        expect(displayFileName('photo\u202Egpj.exe', 'File')).toBe('photogpj.exe');
        expect(
            displayFileName('a\u202A\u202B\u202C\u202D\u2066\u2067\u2068\u2069b.pdf', 'File'),
        ).toBe('ab.pdf');
    });

    it('drops the direction marks too: U+200E, U+200F and U+061C', () => {
        expect(displayFileName('\u200Ea\u200Fb\u061C.pdf', 'File')).toBe('ab.pdf');
    });

    it('keeps every other character, a right-to-left name included', () => {
        expect(displayFileName('rear-hub-crack.jpg', 'File')).toBe('rear-hub-crack.jpg');
        expect(displayFileName('\u05D3\u05D5\u05D7.pdf', 'File')).toBe('\u05D3\u05D5\u05D7.pdf');
    });

    it('falls back to the given word when nothing is left, so no file is nameless', () => {
        expect(displayFileName('\u202E\u2066\u200F', 'File')).toBe('File');
        expect(displayFileName('', 'Datei')).toBe('Datei');
        expect(displayFileName('   ', 'File')).toBe('File');
    });
});
