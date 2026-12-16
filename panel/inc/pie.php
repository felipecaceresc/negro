  </main>
</div>
<?php if (!empty($u)): ?>
<script src="<?= recurso('assets/actividad.js') ?>" data-seccion="<?= e(isset(ACT_SECCIONES[$actual ?? '']) ? $actual : 'cuenta') ?>" data-ver="<?= act_puede_ver($u) ? 1 : 0 ?>" data-yo="<?= (int) $u['id'] ?>" defer></script>
<?php endif; ?>
</body>
</html>
