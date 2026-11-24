const { DataTypes } = require('sequelize');
const sequelize = require('../banco/database');

const ParticipacaoTime = sequelize.define('ParticipacaoTime', {
    status: {
        type: DataTypes.ENUM('Pendente', 'Aceito', 'Recusado'),
        allowNull: false,
        defaultValue: 'Pendente'
    },
    origem: {
        type: DataTypes.ENUM('Convite', 'Solicitacao'),
        allowNull: false
    },
    capitao: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false
    }
}, {
    indexes: [
        {
            unique: true,
            fields: ['usuarioId', 'timeId']
        }
    ]
});

module.exports = ParticipacaoTime;
