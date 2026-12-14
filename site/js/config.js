// Everything that changes between networks lives here.
// On mainnet launch day (16 Dec), set LIVE to "mainnet". Every "Play" link,
// the network badges, the judges' path and wallet signing switch over.
window.RR = {
  LIVE: "testnet", // "testnet" or "mainnet"
  NETWORKS: {
    testnet: {
      label: "Testnet",
      url: "https://onyx.testnets.gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble",
      chainId: "onyx-1",
      chainName: "Gno.land Onyx testnet",
      rpc: "https://rpc.onyx.testnets.gno.land:443",
    },
    mainnet: {
      label: "Mainnet",
      url: "https://gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble",
      chainId: "gnoland-1",
      chainName: "Gno.land",
      rpc: "https://rpc.gno.land:443",
    },
  },
  PKG_PATH: "gno.land/r/g13lyxkm24zf875kuczhv4z45smvmp8me7v3cdg3/rumble",
  MAINNET_DATE: "16 Dec",
  REPO: "https://github.com/temipaul977-lab/realm-rumble",
  ADENA: "https://adena.app",
  FAUCET: "https://faucet.gno.land",
};
