export const SOMNIA_NETWORK = {
  chainId: "0xC3B",
  chainName: "Somnia Testnet",
  nativeCurrency: { name: "STT", symbol: "STT", decimals: 18 },
  rpcUrls: ["https://dream-rpc.somnia.network"],
  blockExplorerUrls: ["https://shannon-explorer.somnia.network"],
};
export const CONTRACT_ADDRESS = "";
export function getMultiplier(startTime) {
  const elapsed = (Date.now() - startTime) / 1000;
  return Math.pow(Math.E, 0.06 * elapsed);
}
