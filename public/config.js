/**
 * S.S.S.R.L Invoice Generator — Google Sheets & Form configuration.
 *
 * HOW TO FILL THIS FILE:
 * 1. Open your Google Sheet and copy the ID between "/d/" and "/edit" in the URL into SHEET_ID.
 * 2. Check the exact tab name at the bottom of the sheet (usually "Form Responses 2") and put it in RESPONSES_TAB.
 * 3. Open your Google Form's "Get pre-filled link" view (Send / 3-dot menu -> Get pre-filled link).
 *    Fill in dummy text for each field, click "Get link", and copy the link.
 * 4. Copy the ID between "/d/e/" and "/viewform" into FORM_ID.
 * 5. Copy each "entry.XXXXXXXXX" parameter from the link into the matching key in ENTRY_IDS.
 * 6. For deleting records from Google Sheet, deploy your Apps Script web app (doPost handling
 *    JSON { secret, recordId } and returning { ok: true, removed }), then put its Web App URL
 *    in DELETE_SCRIPT_URL and your matching secret in DELETE_SECRET.
 * 7. Save this file and redeploy (no rebuild needed if you edit dist/config.js directly).
 */
window.SSRL_CONFIG = {
    SHEET_ID: '1qK7l5LS2wpPtAbjJ1JisSfUYIOgtO639GHSS656nfkM',
    RESPONSES_TAB: 'Form Responses 2',
    FORM_ID: '1FAIpQLSc9Dpngtu2Nrg20CzMCU2p1bHQJWRhmL59-5wA0lyWyu1rL2g',
    DELETE_SCRIPT_URL: 'https://script.google.com/macros/s/AKfycbyWdYQclQwuen4MHoKxoQPsiw3OXAFakMVf5s9-iPHtrQV3ZHZHMef4gJV3_XwjPYe7yw/exec',
    DELETE_SECRET: 'ssrl-del-8kP2qW91xR4mT8vN3zLh',
    ENTRY_IDS: {
        date: 'entry.922620585',
        vehicle: 'entry.1951382676',
        party: 'entry.398520096',
        ownerName: 'entry.1475483927',
        ownerNumber: 'entry.1355833324',
        driverName: 'entry.220282579',
        driverNumber: 'entry.1585531039',
        totalWeight: 'entry.468442446',
        totalWeightPerTon: 'entry.1736770922',
        to: 'entry.273782253',
        tripAmount: 'entry.1617747876',
        halting: 'entry.649379870',
        commission: 'entry.897627904',
        mamul: 'entry.2020089830',
        advance: 'entry.1048458040',
        total: 'entry.761646695',
        recordId: 'entry.2051452576',
        action: 'entry.1785584349',
    },
};