require("@nomicfoundation/hardhat-toolbox");
require('dotenv').config({ path: '../manufacturer-portal/.env' });
require('dotenv').config({ path: './.env' });
const fs = require('fs');

const privKeyRaw = process.env.PRIVATE_KEY || "";
const privKey = privKeyRaw.trim();
const formattedKey = privKey.startsWith("0x") ? privKey : `0x${privKey}`;

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: "0.8.28",
  networks: {
    amoy: {
      url: "https://rpc-amoy.polygon.technology",
      accounts: [formattedKey],
    },
  },
};
