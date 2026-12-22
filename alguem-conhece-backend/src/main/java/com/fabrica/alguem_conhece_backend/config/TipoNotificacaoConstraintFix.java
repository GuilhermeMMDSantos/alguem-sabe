package com.fabrica.alguem_conhece_backend.config;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** O ddl-auto não actualiza a restrição dos valores do enum; sem isto os novos tipos são recusados. */
@Component
public class TipoNotificacaoConstraintFix implements ApplicationRunner {
  private final JdbcTemplate jdbc;

  public TipoNotificacaoConstraintFix(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public void run(ApplicationArguments args) {
    jdbc.execute("alter table notificacoes drop constraint if exists notificacoes_tipo_check");
  }
}
