export const CONTRACT_ADDRESS = "0x8893aE41a2ADa2E0FA7C19e9d27Fdb52Ad766E5e";

export const ABI = [
  // Account functions
  "function createAccount(string calldata username) external",
  "function deposit() external payable",
  "function withdraw(uint256 amount) external",
  "function getMyAccount() external view returns (string memory username, uint256 balance, uint256 totalDeposited, uint256 totalWithdrawn, uint256 totalBets, uint256 totalWon, bool exists)",
  "function getAccount(address player) external view returns (string memory username, uint256 balance, uint256 totalDeposited, uint256 totalWithdrawn, uint256 totalBets, uint256 totalWon, bool exists)",
  "function isUsernameTaken(string calldata username) external view returns (bool)",

  // Game functions
  "function placeBet(uint256 amount) external",
  "function cashOut(uint256 multiplierX100) external",
  "function getCurrentRound() external view returns (uint256 id, uint8 status, uint256 crashPoint, uint256 totalBetsAmount)",
  "function getMyBet() external view returns (uint256 amount, bool cashedOut, uint256 multiplier, uint256 payout)",

  // Operator functions
  "function startRound(uint256 crashPointX100) external",
  "function endRound() external",

  // Owner functions
  "function fundContract() external payable",
  "function withdrawProfits(uint256 amount) external",
  "function setPaused(bool _p) external",
  "function getContractBalance() external view returns (uint256)",
  "function getTotalPlayers() external view returns (uint256)",

  // Events
  "event AccountCreated(address indexed player, string username)",
  "event Deposited(address indexed player, uint256 amount)",
  "event Withdrawn(address indexed player, uint256 amount)",
  "event BetPlaced(uint256 indexed roundId, address indexed player, uint256 amount)",
  "event CashedOut(uint256 indexed roundId, address indexed player, uint256 multiplier, uint256 payout)",
  "event RoundStarted(uint256 indexed roundId, uint256 crashPoint)",
  "event RoundCrashed(uint256 indexed roundId, uint256 crashPoint)",
] as const;
