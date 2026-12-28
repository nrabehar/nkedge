export const PLATFORM_ID = 'root';

export const NKEDGE_MODEL = `
definition user {
  relation self: user @derived
  relation platform: platform @derived

  permission view = self + platform->manage_users + platform->view_audit
  permission find = view + platform->use_market + platform->use_library
  permission manage_account = self
  permission administer = platform->manage_users - self
}

definition service_account {
  relation platform: platform @derived
  relation owner: user

  permission view = owner + platform->manage_integrations + platform->view_audit
  permission manage = owner + platform->manage_integrations
  permission grant = platform->manage_integrations
}

definition group {
  relation platform: platform @derived
  relation manager: user | group#member
  relation member: user | service_account | group#member

  permission view = member + manager + platform->manage_access + platform->view_audit
  permission manage = manager + platform->manage_access
  permission grant_member = manager + platform->manage_access
  permission grant_manager = platform->manage_access
}

definition platform {
  relation owner: user
  relation access_manager: user | group#member
  relation auditor: user | group#member
  relation integration_manager: user | group#member
  relation source_manager: user | service_account | group#member
  relation secret_manager: user | group#member
  relation library_editor: user | service_account | group#member
  relation collection_manager: user | service_account | group#member
  relation signal_manager: user | service_account | group#member
  relation fundamentals_manager: user | service_account | group#member
  relation ai_manager: user | group#member
  relation member: user | user:* | service_account | group#member

  permission administer_platform = owner
  permission manage_access = owner + access_manager
  permission manage_users = owner + access_manager
  permission manage_integrations = owner + access_manager + integration_manager
  permission view_audit = owner + access_manager + auditor
  permission manage_sources = owner + source_manager
  permission manage_secrets = owner + secret_manager
  permission manage_library = owner + library_editor
  permission manage_collection = owner + collection_manager
  permission manage_signals = owner + signal_manager
  permission manage_fundamentals = owner + fundamentals_manager
  permission manage_ai = owner + ai_manager
  permission view_monitor = owner + source_manager + collection_manager + auditor
  permission use_market = owner + member + source_manager + collection_manager
  permission use_library = owner + member + library_editor
  permission use_signals = owner + member + signal_manager
  permission use_fundamentals = owner + member + fundamentals_manager + signal_manager
  permission use_ai = owner + member + ai_manager
  permission use_journal = owner + member
  permission open_admin = view_monitor + manage_access + manage_integrations + manage_secrets + manage_library + manage_signals + manage_fundamentals + manage_ai + administer_platform

  permission grant_owner = owner
  permission grant_access_manager = owner
  permission grant = owner + access_manager
}

definition data_source {
  relation platform: platform @derived
  relation owner: user | service_account
  relation editor: user | service_account | group#member
  relation viewer: user | user:* | service_account | group#member

  permission edit = owner + editor + platform->manage_sources
  permission view = viewer + edit + platform->use_market
  permission delete = owner + platform->manage_sources
  permission grant = owner + platform->manage_access
}

definition instrument {
  relation source: data_source @derived
  relation viewer: user | user:* | service_account | group#member

  permission view = viewer + source->view
  permission manage = source->edit
  permission grant = source->grant
}

definition secret {
  relation platform: platform @derived

  permission view = platform->manage_secrets + platform->manage_sources + platform->manage_fundamentals + platform->manage_ai
  permission write = platform->manage_secrets
}

definition library_family {
  relation platform: platform @derived
  relation editor: user | service_account | group#member
  relation viewer: user | user:* | service_account | group#member

  permission edit = editor + platform->manage_library
  permission view = viewer + edit + platform->use_library
  permission grant = platform->manage_access + platform->manage_library
}

definition library_entry {
  relation family: library_family @derived

  permission view = family->view
  permission edit = family->edit
}
`;
