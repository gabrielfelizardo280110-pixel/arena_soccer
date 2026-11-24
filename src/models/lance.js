
const { DataTypes } = require('sequelize');
const sequelize = require('../banco/database');

const Lance = sequelize.define('Lance', {
    descricao: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    modalidade: {
        type: DataTypes.STRING,
        allowNull: false
    },
    dataJogo: {
        type: DataTypes.DATEONLY,
        allowNull: false
    },
    arquivo: {
        type: DataTypes.STRING,
        allowNull: false
    },
    tipoArquivo: {
        type: DataTypes.ENUM('imagem', 'video'),
        allowNull: false
    },
    visualizacoes: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    }
});

module.exports = Lance;
