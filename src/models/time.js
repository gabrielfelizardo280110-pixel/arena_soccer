
const { DataTypes } = require('sequelize');
const sequelize = require('../banco/database');

const Time = sequelize.define('Time', {
    nome: {
        type: DataTypes.STRING,
        allowNull: false
    },
    sigla: {
        type: DataTypes.STRING(10)
    }
});

module.exports = Time;
