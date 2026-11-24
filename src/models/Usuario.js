
const { DataTypes } = require('sequelize');
const sequelize = require('../banco/database');

const Usuario = sequelize.define('Usuario', {
    nome: {
        type: DataTypes.STRING(100),
        allowNull: false
    },

    email: {
        type: DataTypes.STRING(150),
        allowNull: false,
        unique: true
    },

    senha: {
        type: DataTypes.STRING,
        allowNull: false
    },

    tipo: {
        type: DataTypes.ENUM('atleta', 'usuario'),
        allowNull: false
    },

    modalidade: {
        type: DataTypes.STRING,
        allowNull: true
    },

    dataNascimento: {
        type: DataTypes.DATEONLY,
        allowNull: true
    },

    bio: {
        type: DataTypes.TEXT,
        allowNull: true
    },

    fotoPerfil: {
        type: DataTypes.STRING(500),
        allowNull: true
    }
});

module.exports = Usuario;
