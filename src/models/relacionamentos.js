
const Usuario = require('./Usuario');
const Lance = require('./lance');
const LanceArquivo = require('./lanceArquivo');
const Campeonato = require('./campeonato');
const Time = require('./time');
const Partida = require('./partida');
const ParticipacaoTime = require('./participacaoTime');
const EstatisticaAtleta = require('./estatisticaAtleta');

// Usuários e publicações
Usuario.hasMany(Lance, { foreignKey: 'usuarioId' });
Lance.belongsTo(Usuario, { foreignKey: 'usuarioId' });

Lance.hasMany(LanceArquivo, {
    foreignKey: 'lanceId',
    as: 'arquivos',
    onDelete: 'CASCADE'
});
LanceArquivo.belongsTo(Lance, { foreignKey: 'lanceId' });

// Usuários e campeonatos
Usuario.hasMany(Campeonato, { foreignKey: 'criadorId' });
Campeonato.belongsTo(Usuario, { foreignKey: 'criadorId' });

// Campeonatos e times
Campeonato.hasMany(Time, { foreignKey: 'campeonatoId' });
Time.belongsTo(Campeonato, { foreignKey: 'campeonatoId' });

// Campeonatos e partidas
Campeonato.hasMany(Partida, { foreignKey: 'campeonatoId' });
Partida.belongsTo(Campeonato, { foreignKey: 'campeonatoId' });

// Times e partidas
Time.hasMany(Partida, {
    foreignKey: 'timeCasaId',
    as: 'partidasComoMandante'
});

Time.hasMany(Partida, {
    foreignKey: 'timeForaId',
    as: 'partidasComoVisitante'
});

Partida.belongsTo(Time, {
    foreignKey: 'timeCasaId',
    as: 'timeCasa'
});

Partida.belongsTo(Time, {
    foreignKey: 'timeForaId',
    as: 'timeFora'
});

// Usuários e participação nos times
Usuario.hasMany(ParticipacaoTime, {
    foreignKey: 'usuarioId',
    as: 'participacoesTimes'
});

ParticipacaoTime.belongsTo(Usuario, {
    foreignKey: 'usuarioId'
});

// Times e participação dos atletas
Time.hasMany(ParticipacaoTime, {
    foreignKey: 'timeId',
    as: 'membros'
});

ParticipacaoTime.belongsTo(Time, {
    foreignKey: 'timeId'
});

// Partidas e estatísticas individuais
Partida.hasMany(EstatisticaAtleta, {
    foreignKey: 'partidaId',
    as: 'estatisticasAtletas'
});

EstatisticaAtleta.belongsTo(Partida, {
    foreignKey: 'partidaId'
});

// Atletas e estatísticas
Usuario.hasMany(EstatisticaAtleta, {
    foreignKey: 'usuarioId',
    as: 'estatisticas'
});

EstatisticaAtleta.belongsTo(Usuario, {
    foreignKey: 'usuarioId'
});

// Times e estatísticas individuais
Time.hasMany(EstatisticaAtleta, {
    foreignKey: 'timeId',
    as: 'estatisticasAtletas'
});

EstatisticaAtleta.belongsTo(Time, {
    foreignKey: 'timeId'
});

module.exports = {
    Usuario,
    Lance,
    LanceArquivo,
    Campeonato,
    Time,
    Partida,
    ParticipacaoTime,
    EstatisticaAtleta
};
