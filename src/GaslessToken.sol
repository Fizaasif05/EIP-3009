// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/EIP712.sol";

/**
 * @title GaslessToken
 * @dev ERC20 + EIP-3009 (transferWithAuthorization)
 *      Sepolia testnet ke liye
 */
contract GaslessToken is ERC20, EIP712 {
    using ECDSA for bytes32;

    // EIP-3009 typehash
    bytes32 public constant TRANSFER_WITH_AUTHORIZATION_TYPEHASH =
        keccak256(
            "TransferWithAuthorization(address from,address to,uint256 value,uint256 validAfter,uint256 validBefore,bytes32 nonce)"
        );

    // nonce tracking: from => nonce => used
    mapping(address => mapping(bytes32 => bool)) public authorizationState;

    event AuthorizationUsed(address indexed authorizer, bytes32 indexed nonce);

    constructor(
        string memory name_,
        string memory symbol_,
        uint256 initialSupply
    ) ERC20(name_, symbol_) EIP712(name_, "1") {
        _mint(msg.sender, initialSupply * 10 ** decimals());
    }

    /**
     * @notice Gasless transfer — relayer call karta hai, fee token mein ya alag se
     * @param from      Token owner (jo signature banata hai)
     * @param to        Recipient
     * @param value     Transfer amount (wei units)
     * @param validAfter  Unix timestamp — pehle invalid
     * @param validBefore Unix timestamp — baad mein invalid
     * @param nonce     Random bytes32 (replay protection)
     * @param v, r, s   EIP-712 signature
     */
    function transferWithAuthorization(
        address from,
        address to,
        uint256 value,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 nonce,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external {
        require(block.timestamp > validAfter,  "Auth: not yet valid");
        require(block.timestamp < validBefore, "Auth: expired");
        require(!authorizationState[from][nonce], "Auth: nonce used");

        bytes32 digest = _hashTypedDataV4(
            keccak256(
                abi.encode(
                    TRANSFER_WITH_AUTHORIZATION_TYPEHASH,
                    from,
                    to,
                    value,
                    validAfter,
                    validBefore,
                    nonce
                )
            )
        );

        address signer = digest.recover(v, r, s);
        require(signer == from, "Auth: invalid signature");

        authorizationState[from][nonce] = true;
        emit AuthorizationUsed(from, nonce);

        _transfer(from, to, value);
    }

    /**
     * @dev EIP-712 domain separator (public, frontend ke liye)
     */
    function DOMAIN_SEPARATOR() external view returns (bytes32) {
        return _domainSeparatorV4();
    }
}
