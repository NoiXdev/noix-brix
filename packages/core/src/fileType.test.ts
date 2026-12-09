import { describe, expect, it } from 'vitest';
import { fileIsImage, fileTypeLabel } from './fileType';

describe('fileTypeLabel', () => {
    it('takes the MIME subtype in capitals when it is a short word', () => {
        expect(fileTypeLabel(undefined, 'application/pdf')).toBe('PDF');
        expect(fileTypeLabel('rear-hub-crack.jpg', 'image/jpeg')).toBe('JPEG');
    });

    it("falls back to the name's extension", () => {
        expect(fileTypeLabel('quote-job-1042.pdf')).toBe('PDF');
        expect(fileTypeLabel('wheel.svg', 'image/svg+xml')).toBe('SVG');
        expect(fileTypeLabel('parts.xlsx', 'application/vnd.ms-excel.sheet')).toBe('XLSX');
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
