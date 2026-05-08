
const XLSX = require('xlsx');
const path = require('path');

const filePath = '/Users/zsz/Desktop/template5-multisheet.xlsx';
const workbook = XLSX.readFile(filePath);

console.log('Sheet Names:', workbook.SheetNames);

workbook.SheetNames.forEach(name => {
    const sheet = workbook.Sheets[name];
    const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });
    console.log(`\n--- Sheet: ${name} ---`);
    console.log('Rows:', data.length);
    console.log('First 5 rows:');
    data.slice(0, 5).forEach((row, i) => {
        console.log(`Row ${i}:`, row);
    });
});
