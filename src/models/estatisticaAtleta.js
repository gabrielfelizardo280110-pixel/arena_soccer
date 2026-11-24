
const { DataTypes } = require('sequelize');
const sequelize = require('../banco/database');

const EstatisticaAtleta = sequelize.define('EstatisticaAtleta', {
    gols: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    assistencias: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    cartoesAmarelos: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    cartoesVermelhos: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    },
    participou: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true
    }
}, {
    indexes: [
        {
            unique: true,
            fields: ['partidaId', 'usuarioId']
        }
    ]
});

module.exports = EstatisticaAtleta;
