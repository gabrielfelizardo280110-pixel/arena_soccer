const { DataTypes } = require('sequelize');
const sequelize = require('../banco/database');

const LanceArquivo = sequelize.define('LanceArquivo', {
    arquivo: {
        type: DataTypes.STRING(500),
        allowNull: false
    },
    tipoArquivo: {
        type: DataTypes.ENUM('imagem', 'video'),
        allowNull: false
    },
    mimeType: {
        type: DataTypes.STRING(150),
        allowNull: true
    },
    nomeOriginal: {
        type: DataTypes.STRING(255),
        allowNull: true
    },
    ordem: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    }
});

module.exports = LanceArquivo;