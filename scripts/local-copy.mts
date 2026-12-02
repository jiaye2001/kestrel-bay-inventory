// Saves the imported BlueTide tables from Neon to .local/ so localhost reads them from a
// file instead of Neon (D186). npm run import does this too.
//
//   npm run local-copy
import { saveLocalCopy } from "../model/db";

console.log("Saved local copy:", await saveLocalCopy());
