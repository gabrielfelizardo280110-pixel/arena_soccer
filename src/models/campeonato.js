
const { DataTypes } = require('sequelize');
const sequelize = require('../banco/database');

const Campeonato = sequelize.define('Campeonato', {
    nome: {
        type: DataTypes.STRING,
        allowNull: false
    },
    modalidade: {
        type: DataTypes.STRING,
        allowNull: false
    },
    formato: {
        type: DataTypes.ENUM(
            'pontos corridos',
            'mata-mata',
            'fase de liga',
            'amistoso'
        ),
        allowNull: false
    },
    descricao: {
        type: DataTypes.TEXT
    },
    status: {
        type: DataTypes.STRING,
        defaultValue: 'Em andamento'
    }
});

module.exports = Campeonato;
