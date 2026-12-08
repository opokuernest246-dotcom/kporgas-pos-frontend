/** Display only. All money arithmetic happens on the server with exact decimals. */
export const formatGHS = (v: string | number) =>
  `GH₵ ${Number(v).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
