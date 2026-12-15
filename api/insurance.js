import { handleInsurance } from '../server/insurance-handler.mjs';
export default async function handler(req, res) {
  return handleInsurance(req, res);
}
