# 1500chan-scripts
Conjunto modular de 7 userscripts para o 1500chan (Violentmonkey) + tema Vantablack opcional

## Instalação rápida (Violentmonkey)

1. Tenha a extensão **Violentmonkey** instalada no navegador.
2. Clique no link do script que quiser instalar:
   - `[1/7]` [Catálogo](https://raw.githubusercontent.com/anon01001001/1500chan-scripts/main/01-catalogo-flash.user.js)
   - `[2/7]` [Auto-expandir Imagens](https://raw.githubusercontent.com/anon01001001/1500chan-scripts/main/02-auto-expandir-imagens.user.js)
   - `[3/7]` [Ajustar Mídias Fit-to-Screen](https://raw.githubusercontent.com/anon01001001/1500chan-scripts/main/03-ajustar-midias-fit-screen.user.js)
   - `[4/7]` [Ocultar Posts e Leitura 1x1](https://raw.githubusercontent.com/anon01001001/1500chan-scripts/main/04-ocultar-posts-leitura-1x1.user.js)
   - `[5/7]` [Auto-esconder Mídias](https://raw.githubusercontent.com/anon01001001/1500chan-scripts/main/05-auto-esconder-midias.user.js)
   - `[6/7]` [Hover 4chan X](https://raw.githubusercontent.com/anon01001001/1500chan-scripts/main/06-hover-4chanx.user.js)
   - `[7/7]` [Thread Watcher Anti-404](https://raw.githubusercontent.com/anon01001001/1500chan-scripts/main/07-thread-watcher-anti404.user.js)
3. **CSS opcional:** [tema-vantablack.css](https://raw.githubusercontent.com/anon01001001/1500chan-scripts/main/tema-vantablack.css) (é só copiar e colar na aba de CSS customizado em `[Opções]` do 1500chan).

---

### Catálogo: Flash + 2º Plano + Esconder ([1/7] Catalogo)

Link Raw: https://raw.githubusercontent.com/anon01001001/1500chan-scripts/main/01-catalogo-flash.user.js

Transforma o catálogo do 1500chan em uma caixa de entrada prática: além de confirmar com um flash laranja cada fio clicado, permite abrir tópicos em segundo plano só com o clique esquerdo e esconder automaticamente os fios já abertos para limpar a tela ao longo do dia.

1. Flash visual instantâneo ao clicar: Ao abrir um fio no catálogo (com clique esquerdo ou botão do meio/scroll), o card dá um clarão laranja na hora para confirmar que o clique pegou.

2. Selo ✓ e borda laranja nos fios abertos: No modo padrão, depois do flash o card fica marcado com uma borda laranja no topo e um selo ✓ no canto superior direito.

3. Abrir em 2º plano com clique esquerdo (opcional, desativado por padrão): Ligando "Abrir em 2o plano (clique esq.)" na barra do topo do catálogo, um clique esquerdo normal já abre o fio na aba ao lado em segundo plano, sem precisar segurar Ctrl e sem tirar você do catálogo.

4. Esconder ao abrir (opcional, desativado por padrão): Ligando "Esconder ao abrir", o card dá um flash rápido (50 ms) e some da grade, reagrupando os outros fios sem deixar buracos. Assim você vai limpando o catálogo e, quando voltar mais tarde, só aparecem fios novos.

5. Memória permanente e sincronizada: Salva até os últimos 3.000 fios abertos no localStorage do navegador (continua salvo mesmo fechando o navegador ou desligando o PC), mantém as marcações mesmo ao ordenar ou filtrar o catálogo e sincroniza tudo entre abas abertas.

6. Barra de segurança no topo do catálogo:
  - Desfazer: restaura na hora o último fio aberto ou escondido na página atual.
  - Mostrar ocultos (N): exibe temporariamente os fios escondidos com transparência e coloca um botão ↺ no canto superior esquerdo de cada card para restaurar só aquele tópico.
  - Restaurar /board/ (N): limpa todos os fios marcados ou escondidos apenas da board atual (exige um segundo clique de confirmação em vermelho para evitar acidentes).

7. Peso zero fora do catálogo: Se você estiver dentro de um fio ou no índice da board, o script encerra logo no início sem carregar CSS nem gastar memória.

---

### Auto-expandir Imagens ([2/7] Auto-expandir Imagens)
Link Raw: https://raw.githubusercontent.com/anon01001001/1500chan-scripts/main/02-auto-expandir-imagens.user.js

Para quem prefere abrir um fio e já ver todas as imagens abertas sem precisar ficar clicando em "Expandir todas as imagens" toda vez. Funciona sozinho e combina bem com o módulo [3/7] para manter as imagens ajustadas à tela.

1. Desativado por padrão: Depois de instalar, nada muda no site até você marcar a opção. A preferência fica salva no navegador (localStorage) e sincroniza entre todas as abas abertas.

2. Dois lugares fáceis para ligar ou desligar: Adiciona a caixinha "Auto-expandir" no topo do fio (logo ao lado de "Expandir todas as imagens") e também a opção "Expandir imagens por padrão (Auto-expandir)" dentro do menu [Opções].

3. Expansão automática ao entrar no fio: Com a opção ligada, ao abrir qualquer thread o script aciona automaticamente o "Expandir todas as imagens" nativo do chan.

4. Expande também posts novos do auto-reload: Quando chegam respostas novas pelo atualizador automático do fio, ele expande sozinho as imagens (JPG, PNG, GIF, WEBP, BMP e SVG), sem mexer em vídeos, posts minimizados ou previews de hover.

5. Sem conflito com o Auto-esconder ([5/7]): Se você também usar o módulo de Auto-esconder Mídias, ligar o Auto-expandir desativa o Auto-esconder automaticamente (e vice-versa) para os dois não brigarem entre si.

6. Leve e sem peso no catálogo: Só atua na expansão dentro de threads e não usa observadores pesados na página inteira.

---

### Ajustar Mídias Expandidas ([3/7] Fit-to-Screen)
Link Raw: https://raw.githubusercontent.com/anon01001001/1500chan-scripts/main/03-ajustar-midias-fit-screen.user.js

Resolve o problema clássico de clicar em uma imagem gigante ou em um vídeo vertical no 1500chan e ele estourar para fora da tela. Enquadra tudo automaticamente no tamanho visível do seu monitor (no estilo do 4chan X), descontando a barra fixa de boards no topo. Funciona sozinho e combina muito bem com o [2/7] Auto-expandir.

1. Enquadramento automático na tela: Ao expandir qualquer foto, GIF ou vídeo (.webm/.mp4), o script ajusta a largura e a altura para caberem inteiros na janela do navegador sem distorcer a proporção e sem quebrar o layout do post. Também recalcula automaticamente se você redimensionar a janela.

2. Shift + clique para tamanho real (1:1): Precisa ler um print muito comprido ou ver um detalhe pequeno na resolução original? Segure Shift e clique na imagem ou vídeo já expandido para alternar entre o modo ajustado à tela e o tamanho real 1:1.

3. Rolagem suave para enquadrar o que você abriu: Quando você clica manualmente para expandir uma imagem ou vídeo (inclusive pelos links "ver uma vez" e "vez repetidamente"), a página dá uma ajeitada suave se a mídia ficar cortada pela barra superior ou pela borda inferior da tela.

4. Opção no menu [Opções] (ativado por padrão): Como o propósito único desse módulo é ajustar as mídias, ele já vem ligado por padrão, mas você pode ligar ou desligar quando quiser pela caixa "Ajustar midias expandidas a tela (estilo 4chan X)" dentro de [Opções]. A preferência fica salva no navegador e sincroniza entre abas.

5. Compatível com tudo e super leve: Funciona normalmente junto com "Expandir todas as imagens" e ao fechar vídeos, nunca interfere em previews de hover ou quotes inline, não usa observadores pesados (reage apenas a eventos leves de clique e carregamento) e encerra logo no início se você estiver no catálogo.

---

### Ocultar Posts + Leitura 1x1 + Auto-Scroll + Quotes ([4/7] Ocultar Posts)
Link Raw: https://raw.githubusercontent.com/anon01001001/1500chan-scripts/main/04-ocultar-posts-leitura-1x1.user.js

Dá controle total para ler fios longos sem se perder: adiciona botões para minimizar respostas individualmente, um modo opcional de leitura um por um com rastro de brilho verde acumulado nos posts já lidos, botão para limpar apenas o fio atual e preview completo ao passar o mouse em quotes de posts minimizados.

1. Minimizar respostas com [-] e [+]: Coloca o botão [-] no canto esquerdo de cada resposta. Ao clicar, o post recolhe deixando apenas a linha do cabeçalho (pausando qualquer vídeo ou áudio dentro dele) e o estado fica salvo no navegador (guarda até os últimos 5.000 posts ocultos).

2. Auto-scroll para o próximo post: Quando você minimiza uma resposta (ou o OP), a página rola suavemente para alinhar o próximo post visível logo abaixo da barra superior. Se não quiser a rolagem automática, basta desmarcar "Rolar para o proximo post ao minimizar" dentro do menu [Opções].

3. Modo Leitura 1x1 (opcional, desativado por padrão): Caixinha "Leitura 1x1" na barra do topo do fio que liga e desliga na hora, sem precisar dar F5. Quando ativada, recolhe todas as respostas deixando apenas o OP aberto e guarda o histórico de lidos separado dos seus hides normais (até 5.000 posts). Posts novos que chegarem pelo auto-reload já entram minimizados e sem marcação, deixando claro onde você parou.

4. Escolha entre 1x1: Manual e 1x1: Auto: Ao lado de "Leitura 1x1", um botão permite escolher o ritmo de leitura (salvo no navegador):
  - 1x1: Manual (padrão): clicar em [+] abre o post e alinha no topo; clicar em [-] marca como lido, recolhe e rola até o próximo post ainda minimizado para você abrir quando quiser.
  - 1x1: Auto: clicar em [-] fecha o post atual e já abre o próximo automaticamente alinhado no topo; abrir outro post recolhe o anterior sozinho (segurar Ctrl ou Shift permite manter mais de um post aberto ao mesmo tempo).

5. Rastro de brilho verde acumulado e selo ✓: No modo Leitura 1x1, cada resposta lida ganha o selo ✓ verde, dá um pulso luminoso ao fechar e fica com borda lateral e brilho verde esmeralda suaves que vão se acumulando conforme você avança pela thread.

6. Botão Desocultar tudo (N) / Limpar lidos (N) só do fio atual: Aparece na barra do topo e também no rodapé (ao lado de [Go to top]), ficando invisível quando o contador está em zero.
  - No modo normal: "Desocultar tudo (N)" restaura todas as respostas minimizadas (e o OP, se estiver recolhido) estritamente do fio aberto, sem mexer em outros tópicos.
  - Na Leitura 1x1: muda para "Limpar lidos (N)", removendo o brilho verde e recolhendo as respostas somente daquela thread.

7. Preview e pulo em >>quotes de posts minimizados + botão ↩ Voltar: Passar o mouse em um >>numero que aponta para uma resposta ou OP minimizado abre o conteúdo completo em uma caixa flutuante. Clicar no link pula direto até o post com um destaque laranja pulsante e exibe o botão flutuante "↩ Voltar" no canto inferior esquerdo para retornar ao ponto exato onde você estava lendo.

8. Sincronizado entre abas e peso zero no catálogo: Todas as opções, hides e posts lidos sincronizam automaticamente entre abas abertas do 1500chan, novos posts do auto-reload são processados na hora e o script encerra logo no início se você estiver no catálogo.

---

### Auto-esconder Mídias ([5/7] Auto-esconder Midias)
Link Raw: https://raw.githubusercontent.com/anon01001001/1500chan-scripts/main/05-auto-esconder-midias.user.js

Ideal para navegar no 1500chan com mais discrição ou evitar spoilers visuais: substitui as miniaturas dos posts por caixas cinzas escuras que continuam clicáveis e prontas para abrir normalmente. Funciona sozinho e forma a dupla perfeita com o módulo [6/7] Hover 4chan X.

1. Desativado por padrão: Nada fica oculto logo após instalar. A opção só entra em ação quando você marca a caixinha "Auto-esconder" na barra do topo do fio, e a escolha fica salva no navegador (localStorage) com sincronização entre abas.

2. Caixas cinzas discretas sem quebrar o layout: Em vez de sumir com o bloco do arquivo, o script deixa a miniatura invisível dentro de uma caixa cinza escura com borda discreta que clareia de leve ao passar o mouse, mantendo o tamanho original do post intacto.

3. Clique normal e compatibilidade total com o Hover ([6/7]): Mesmo escondida na caixa cinza, a área continua totalmente interativa. Você pode clicar normalmente para expandir a foto ou dar play no vídeo, ou apenas passar o mouse por cima para espiar em preview caso também use o [6/7] Hover 4chan X.

4. Abertura e fechamento sem bugs (inclusive em .webm e .mp4): Quando você expande uma imagem ou abre um vídeo, a mídia aparece normalmente na tela. Assim que você fecha a imagem ou o player de vídeo, o script restaura a caixa cinza no lugar sem deixar o bloco preto nem travar cliques e hovers futuros.

5. Respeita os controles nativos do site: Funciona em harmonia com o botão "(esconder)" nativo de cada arquivo e também sincroniza automaticamente quando você usa "Expandir todas as imagens".

6. Posts novos já chegam protegidos e peso zero no catálogo: Respostas novas trazidas pelo auto-reload do fio já entram com a mídia escondida na caixa cinza. Se você estiver no catálogo, o script encerra logo no início sem carregar CSS nem gastar memória.

---

### Hover 4chan X: Fotos e Vídeos ([6/7] Hover 4chan X)
Link Raw: https://raw.githubusercontent.com/anon01001001/1500chan-scripts/main/06-hover-4chanx.user.js

Permite espiar fotos, GIFs e vídeos em tamanho grande apenas passando o mouse sobre a miniatura, sobre a caixa cinza do [5/7] Auto-esconder ou sobre o nome do arquivo, no estilo do 4chan X, sem precisar clicar nem abrir abas novas.

1. Abertura instantânea com pré-carregamento leve na tela: Dentro das threads, o script pré-carrega e já decodifica em memória apenas as imagens e GIFs visíveis na tela (e logo abaixo dela), com limites seguros para não pesar o navegador: no máximo 2 downloads por vez, limite de 2,5 MB por imagem, cache máximo de 50 imagens em RAM e nunca pré-carrega vídeos.

2. Sem espera e sem "Carregando..." travado: Se você passar o mouse em uma foto antes do pré-carregamento terminar (ou maior que 2,5 MB), o preview abre na hora usando a miniatura já em cache no tamanho proporcional final com um selo discreto "HD..." no canto, trocando suavemente para a imagem nítida assim que ela termina de carregar.

3. Vídeos reproduzidos direto no hover (.webm, .mp4, .mov, .ogv e .m4v): Mostra a capa com o aviso "VIDEO..." enquanto carrega e inicia a reprodução automática em loop (volume em 60%). Se o navegador bloquear o som automático antes de você interagir com a página, o vídeo toca normalmente no mudo com o aviso "MUDO".

4. Posicionamento inteligente dentro da tela: Calcula automaticamente o espaço livre à direita ou à esquerda do cursor (ou centraliza se a mídia for muito grande), encaixando a imagem ou vídeo em até 96% da tela sem distorcer a proporção e acompanhando o movimento do mouse.

5. Funciona mesmo após abrir e fechar vídeos: Guarda o link real do arquivo logo no início da página, então o hover continua funcionando normalmente mesmo depois que você abre e fecha um .webm ou .mp4 no player nativo do chan.

6. Sem atrapalhar a navegação: Não dispara hover se a imagem ou o vídeo já estiver expandido no post e ignora botões auxiliares (esconder, imgops, iqdb, google, ver uma vez, vez repetidamente). Ao clicar na tela, tirar o mouse, apertar Esc ou trocar de aba, o preview fecha e interrompe o vídeo imediatamente.

7. Posts novos e peso zero no catálogo: Respostas novas trazidas pelo auto-reload entram automaticamente no pré-carregamento leve. Se você estiver no catálogo, o script encerra logo no início sem carregar CSS nem gastar memória.

---

### Thread Watcher + Caixa de (You) Anti-404 ([7/7] Thread Watcher)
Link Raw: https://raw.githubusercontent.com/anon01001001/1500chan-scripts/main/07-thread-watcher-anti404.user.js

Funciona como um porteiro com caixa de correio fixo no topo do 1500chan (inclusive no catálogo). Em vez de deixar várias abas abertas apertando F5 ou perder uma resposta porque o fio caiu antes de você voltar, ele vigia os tópicos sozinho e arquiva no seu navegador tudo o que respondem para você, preservando texto e mídias como um mini binóculos de como o post realmente era.

1. Painel fixo no topo direito (Watcher (4 +2) (You) 1): Fica posicionado ao lado de [Opções] em todas as páginas do site. Mostra quantos fios você está vigiando (4), quantas respostas novas chegaram neles (+2) e quantos quotes diretos você recebeu ((You) 1), acendendo em laranja forte quando há novidade. Clicar nele abre ou fecha a janela.

2. Vigiar fios (automático ou manual):
  - Automático: assim que você cria um fio ou envia uma resposta, o Watcher já começa a vigiar aquele tópico sozinho. Ao abrir um fio onde você já tinha postado antes, ele também reconhece seus posts automaticamente.
  - Manual: no topo de cada thread há o botão "+ Vigiar fio". Clicando nele, você acompanha o fio mesmo sem ter postado lá; clicando de novo ("✓ Vigiando fio"), ele para de vigiar.

3. Vigilância automática leve e sem travar: A cada 50 segundos (enquanto a aba estiver visível, e também ao voltar para ela), ele verifica os fios acompanhados. Se nenhuma resposta nova chegou, pula o processamento da página; se houver várias abas do 1500chan abertas, apenas uma faz a checagem por vez.

4. Checar em 2º plano (opcional, desativado por padrão): Na barra interna do Watcher existe a caixinha "Checar em 2o plano". Marcando essa opção, o script continua checando os fios a cada 90 segundos mesmo com a aba em segundo plano.

5. Aba (You) (Caixa de correio Anti-404 completa): Sempre que alguém cita um post seu (>>numero), o Watcher salva uma cópia completa da resposta no seu navegador (armazena até 150 respostas), incluindo:
  - Seu post citado com botão [+ ver inteiro] para expandir até 2.000 caracteres e lembrar do contexto exato.
  - O texto completo de quem te respondeu, já formatado com greentext verde e quotes laranja.
  - Imagens e GIFs em resolução real (até 5 MB por arquivo, suportando até 4 anexos por post). Clicar na imagem amplia em nitidez total para ler prints pequenos mesmo depois do 404.
  - Vídeos reproduzíveis (.webm, .mp4, .mov, .ogv e .m4v até 8 MB por arquivo) direto dentro do painel, com miniatura de capa, botão [Ampliar] e pausa automática ao fechar a janela. Se o arquivo passar do limite de tamanho, ele salva a miniatura com o aviso do tamanho para não pesar o navegador.
  - Proteção Anti-404: se o fio morrer ou for deletado, aparece a etiqueta vermelha 404, mas todo o texto e as mídias arquivadas no IndexedDB continuam ali para você ver.

6. Organizar e limpar suas respostas ((You)):
  - Só não lidos: oculta temporariamente da lista o que você já leu, sem apagar seu histórico.
  - Lido (em cada card), clique no link do post e Ler tudo (no topo): marcam uma resposta ou todas de uma vez como lidas.
  - × (no card) e Limpar lidos: apagam uma resposta específica ou todas as já lidas, removendo também os arquivos de mídia salvos no navegador.

7. Aba Fios (Lista compacta dos tópicos acompanhados): Mostra cada fio em 1 linha com a board (/b/), título clicável, selo OP (quando o fio é seu), total de respostas (42p), contador laranja de novas respostas (+3), etiqueta vermelha 404 se caiu e botão × para parar de vigiar. O botão "Limpar 404" remove todos os fios mortos de uma vez.

8. Controles rápidos no cabeçalho:
  - Notif.: liga ou desliga avisos pop-up do navegador/Windows quando chega um (You) novo (clicar no aviso já abre o post).
  - Checar: faz uma checagem imediata sem esperar o intervalo.
  - Ampliar / Normal: alterna a largura da janela entre média (cerca de metade da tela) e ampla (cerca de 74% da tela), lembrando a sua escolha.
  - Fechar rápido: funciona clicando no ×, clicando fora da janela ou apertando Esc.

9. Sincronização entre abas: Tudo o que você faz em uma aba (vigiar ou parar um fio, marcar como lido, limpar ou mudar preferências) atualiza sozinho em todas as outras abas abertas do 1500chan.

---

### Tema Vantablack (#000000) & Laranja Vivo (CSS Customizado)
Link Raw: https://raw.githubusercontent.com/anon01001001/1500chan-scripts/main/tema-vantablack.css

Tema escuro em preto absoluto (#000000) com detalhes em laranja vivo, feito para reduzir o brilho da tela sem perder contraste na leitura. Pode ser aplicado direto na aba de CSS customizado dentro de [Opções] do próprio 1500chan (ou via extensão como Stylus) e foi desenhado para combinar visualmente com todos os 7 scripts do pacote.

1. Fundo 100% preto puro e barra de rolagem combinando: Remove qualquer fundo cinza ou imagem de fundo, deixando a página inteira em #000000 com texto em cinza claro (#d8d8d8) e barra de rolagem discreta (trilho preto com barra em laranja escuro que acende ao passar o mouse, compatível com Firefox e navegadores Chromium).

2. Posts limpos, destaques e previews flutuantes: As caixas de resposta ficam em preto absoluto com borda fina e detalhe lateral esquerdo em laranja escuro, sem sombras nem cantos arredondados. Ao clicar em um quote, o post destacado ganha fundo escuro sutil e borda laranja forte; os previews flutuantes (nativos do chan e os de posts minimizados do [4/7]) seguem o mesmo visual.

3. Leitura clara de cabeçalhos, greentext e spoilers: Nomes, assuntos, tripcodes, backlinks e links ficam em tons de laranja, enquanto datas, números de post e informações de arquivo ficam em cinza suave para não poluir a tela. O greentext permanece no verde clássico (#78b33e) e os spoilers ficam em marrom escuro, revelando o texto claro ao passar o mouse.

4. Interface completa em modo escuro: Adapta barras superior e inferior de boards, títulos, avisos, divisórias, formulários, janela de Resposta Rápida (Quick Reply) e seu botão flutuante, janela de [Opções], menus de post, campos de texto e botões, com destaque laranja ao focar ou passar o mouse.

5. Catálogo e paginação integrados: Os cards do catálogo e a barra de páginas ficam em preto puro com borda discreta que acende em laranja vivo ao passar o mouse.

6. Integração com os botões [-] e [+] do módulo [4/7]: Estiliza o botão de minimizar respostas do script [4/7], trocando os colchetes de texto por um quadradinho compacto e alinhado (laranja escuro quando o post está aberto e preto discreto quando está recolhido). O CSS também funciona perfeitamente sozinho, mesmo sem instalar nenhum dos scripts.

---

Os 7 scripts funcionam todos de forma independente (juntos ou separados) e também sem o CSS do tema Vantablack, sem quebrar nada.

Os únicos detalhes visuais para quem não usar o CSS são:
  - Botões [-] e [+] do [4/7]: aparecem no formato clássico com colchetes ([-] / [+]) em vez de quadradinhos com borda, funcionando exatamente igual.
  - Painéis e botões com visual escuro próprio: a barra do catálogo ([1/7]), os botões e previews do [4/7], as caixas cinzas ([5/7]), a moldura do Hover ([6/7]) e a janela do Thread Watcher ([7/7]) já têm fundo escuro e texto claro/laranja definidos nos scripts. Em temas escuros combinam direto; em temas claros continuam legíveis e funcionais, apenas contrastando como painéis escuros (e o brilho verde da Leitura 1x1 fica mais discreto do que no preto puro).

O CSS é totalmente opcional, servindo só como bônus visual para deixar o 1500chan inteiro em preto absoluto com laranja e combinando com os scripts.
