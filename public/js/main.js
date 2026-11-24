
document.addEventListener('DOMContentLoaded', () => {

    // Cadastro de atleta.
    const tipo = document.getElementById('tipo');
    const campoModalidade = document.getElementById('campo-modalidade');
    const campoNascimento = document.getElementById('campo-nascimento');

    if (tipo) {
        const modalidade = document.getElementById('modalidade');
        const dataNascimento = document.getElementById('dataNascimento');

        function atualizarCampo() {
            const atleta = tipo.value === 'atleta';

            if (campoModalidade) {
                campoModalidade.hidden = !atleta;
            }

            if (campoNascimento) {
                campoNascimento.hidden = !atleta;
            }

            if (modalidade) {
                modalidade.required = atleta;
            }

            if (dataNascimento) {
                dataNascimento.required = atleta;
            }
        }

        tipo.addEventListener('change', atualizarCampo);
        atualizarCampo();
    }

    // Alternância entre tema claro e escuro.
    const botaoTema = document.getElementById('alternar-tema');
    const iconeTema = document.getElementById('icone-tema');
    const textoTema = document.getElementById('texto-tema');

    function aplicarTema(tema) {
        const temaAtual = tema === 'light' ? 'light' : 'dark';

        document.documentElement.setAttribute('data-theme', temaAtual);
        document.body.setAttribute('data-theme', temaAtual);

        if (iconeTema) {
            iconeTema.textContent = temaAtual === 'dark' ? '☀' : '☾';
        }

        if (textoTema) {
            textoTema.textContent = temaAtual === 'dark'
                ? 'Tema claro'
                : 'Tema escuro';
        }

        try {
            localStorage.setItem('arenaSportsTema', temaAtual);
        } catch (erro) {
            console.warn('Não foi possível salvar a preferência de tema.');
        }
    }

    let temaInicial = 'dark';

    try {
        temaInicial = localStorage.getItem('arenaSportsTema') || 'dark';
    } catch (erro) {
        temaInicial = 'dark';
    }

    aplicarTema(temaInicial);

    if (botaoTema) {
        botaoTema.addEventListener('click', (evento) => {
            evento.preventDefault();

            const temaAtual =
                document.documentElement.getAttribute('data-theme');

            aplicarTema(
                temaAtual === 'dark' ? 'light' : 'dark'
            );
        });
    }

    // Pré-visualização dos arquivos selecionados.
    const campoArquivos = document.getElementById('arquivos');
    const areaPreview = document.getElementById('preview-arquivos');

    if (campoArquivos && areaPreview) {
        campoArquivos.addEventListener('change', () => {
            areaPreview.innerHTML = '';

            const arquivos = Array.from(campoArquivos.files || []);

            if (arquivos.length > 10) {
                alert('Você pode selecionar até 10 arquivos por publicação.');

                campoArquivos.value = '';
                return;
            }

            arquivos.forEach((arquivo) => {
                const url = URL.createObjectURL(arquivo);

                const item = document.createElement('div');
                item.className = 'preview-item';

                let midia;

                if (arquivo.type.startsWith('video/')) {
                    midia = document.createElement('video');
                    midia.controls = true;
                    midia.muted = true;

                } else if (arquivo.type.startsWith('image/')) {
                    midia = document.createElement('img');
                    midia.alt = 'Pré-visualização da imagem';

                } else {
                    midia = document.createElement('div');
                    midia.className = 'preview-unsupported';
                    midia.textContent = 'Prévia indisponível';
                }

                if (
                    midia.tagName === 'IMG' ||
                    midia.tagName === 'VIDEO'
                ) {
                    midia.src = url;
                }

                const nome = document.createElement('span');
                nome.textContent = arquivo.name;

                item.appendChild(midia);
                item.appendChild(nome);

                areaPreview.appendChild(item);
            });
        });
    }

});
