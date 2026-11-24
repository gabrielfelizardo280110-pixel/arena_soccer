
const { DataTypes } = require('sequelize');
const sequelize = require('../banco/database');

const Partida = sequelize.define('Partida', {
    data: {
        type: DataTypes.DATE,
        allowNull: false
    },
    placarCasa: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    placarFora: {
        type: DataTypes.INTEGER,
        defaultValue: 0
    },
    status: {
        type: DataTypes.ENUM(
            'Agendada',
            'Ao vivo',
            'Encerrada'
        ),
        defaultValue: 'Agendada'
    },
    grupo: {
        type: DataTypes.STRING,
        allowNull: true
    },
    estatisticas: {
        type: DataTypes.JSON,
        allowNull: true
    }
});

module.exports = Partida;
