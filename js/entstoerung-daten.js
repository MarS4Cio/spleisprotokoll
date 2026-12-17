// Vorgaben und spätere Salesforce-Anbindung für den Entstörungsbericht

// Diese Felder liefert später Salesforce (im Formular gesperrt).
// Station-Nr. (ST_Nr) und MAC-Nr. (ST_Mac) hier ergänzen, sobald sie dort gepflegt sind.
const SALESFORCE_FELDER = ['OB_Adresse', 'OB_Name', 'OB_Tel', 'ST_Regler'];
const SALESFORCE_TEXT = 'Von Salesforce vorgegeben';

// Vorbelegt, aber änderbar
const STANDARDWERTE = { ZE_Datum: heuteText };

// Hier kommt später die echte Übergabe an Salesforce hin
async function anSalesforceUebergeben(bericht) {
  return { demo: true, bericht };
}
