# 04 — Complete Backend API Inventory & Specifications

This document catalogues all RESTful API endpoints discovered across the PharmaAI backend routers.

| Module / Domain | HTTP Method | Endpoint Path | Function / Operation | Router File | Authentication | Implementation Status |
| :--- | :---: | :--- | :--- | :--- | :---: | :---: |
| Auth | `POST` | `/api/v1/auth/token` | `login()` | `auth.py` | Public (OAuth2) | **IMPLEMENTED** |
| Auth | `GET` | `/api/v1/auth/me` | `get_my_profile()` | `auth.py` | JWT Required | **IMPLEMENTED** |
| Auth | `GET` | `/api/v1/auth/users` | `list_all_users()` | `auth.py` | JWT Required | **IMPLEMENTED** |
| Auth | `POST` | `/api/v1/auth/users` | `update_user_account()` | `auth.py` | JWT Required | **IMPLEMENTED** |
| Auth | `GET` | `/api/v1/auth/roles/matrix` | `get_roles_permissions_matrix()` | `auth.py` | JWT Required | **IMPLEMENTED** |
| Analytics Platform | `POST` | `/api/v1/ingestion/upload` | `upload_source_qms_pdf()` | `analytics_platform.py` | JWT Required | **IMPLEMENTED** |
| Analytics Platform | `GET` | `/api/v1/ingestion/history` | `get_ingestion_history()` | `analytics_platform.py` | JWT Required | **IMPLEMENTED** |
| Analytics Platform | `GET` | `/api/v1/ingestion/documents/{doc_id}` | `get_ingestion_document_detail()` | `analytics_platform.py` | JWT Required | **IMPLEMENTED** |
| Analytics Platform | `POST` | `/api/v1/ingestion/documents/{doc_id}/validate` | `validate_source_document()` | `analytics_platform.py` | JWT Required | **IMPLEMENTED** |
| Analytics Platform | `GET` | `/api/v1/trackwise/config` | `get_trackwise_integration_config()` | `analytics_platform.py` | JWT Required | **IMPLEMENTED** |
| Analytics Platform | `POST` | `/api/v1/trackwise/test-connection` | `test_trackwise_connection()` | `analytics_platform.py` | JWT Required | **IMPLEMENTED** |
| Analytics Platform | `POST` | `/api/v1/trackwise/sync` | `trigger_trackwise_read_only_sync()` | `analytics_platform.py` | JWT Required | **IMPLEMENTED** |
| Analytics Platform | `GET` | `/api/v1/analytics/executive-summary` | `get_executive_analytical_summary()` | `analytics_platform.py` | JWT Required | **IMPLEMENTED** |
| Analytics Platform | `GET` | `/api/v1/analytics/deviation-stages` | `get_deviation_stage_chronology_analytics()` | `analytics_platform.py` | JWT Required | **IMPLEMENTED** |
| Analytics Platform | `POST` | `/api/v1/batch-variation/datasets` | `create_batch_variation_dataset()` | `analytics_platform.py` | JWT Required | **IMPLEMENTED** |
| Analytics Platform | `GET` | `/api/v1/batch-variation/datasets` | `list_batch_variation_datasets()` | `analytics_platform.py` | JWT Required | **IMPLEMENTED** |
| Analytics Platform | `GET` | `/api/v1/batch-variation/datasets/{dataset_id}` | `get_batch_comparison_table()` | `analytics_platform.py` | JWT Required | **IMPLEMENTED** |
| Analytics Platform | `POST` | `/api/v1/batch-variation/datasets/{dataset_id}/analyze` | `run_statistical_analysis()` | `analytics_platform.py` | JWT Required | **IMPLEMENTED** |
| Analytics Platform | `GET` | `/api/v1/analytical-review/records` | `get_oos_oot_analytical_records()` | `analytics_platform.py` | JWT Required | **IMPLEMENTED** |
| Analytics Platform | `POST` | `/api/v1/ai-investigation/sessions` | `create_ai_investigation_session()` | `analytics_platform.py` | JWT Required | **IMPLEMENTED** |
| Analytics Platform | `GET` | `/api/v1/ai-investigation/sessions` | `list_ai_investigation_sessions()` | `analytics_platform.py` | JWT Required | **IMPLEMENTED** |
| Analytics Platform | `GET` | `/api/v1/ai-investigation/sessions/{session_id}` | `get_ai_investigation_session_detail()` | `analytics_platform.py` | JWT Required | **IMPLEMENTED** |
| Analytics Platform | `POST` | `/api/v1/ai-investigation/sessions/{session_id}/why-turn` | `respond_to_why_question()` | `analytics_platform.py` | JWT Required | **IMPLEMENTED** |
| Analytics Platform | `POST` | `/api/v1/ai-investigation/sessions/{session_id}/submit-qa` | `submit_investigation_for_qa_review()` | `analytics_platform.py` | JWT Required | **IMPLEMENTED** |
| Analytics Platform | `POST` | `/api/v1/ai-investigation/sessions/{session_id}/qa-review` | `review_ai_investigation_artifact()` | `analytics_platform.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `GET` | `/api/v1/variant-analysis/specifications` | `list_specifications()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `POST` | `/api/v1/variant-analysis/specifications/upload` | `upload_specifications_to_library()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `GET` | `/api/v1/variant-analysis/specifications/{spec_id}` | `get_specification()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `GET` | `/api/v1/variant-analysis/specifications/{spec_id}/download` | `download_specification()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `POST` | `/api/v1/variant-analysis/specifications/{spec_id}/archive` | `archive_specification()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `POST` | `/api/v1/variant-analysis/specifications/{spec_id}/retry` | `retry_specification_extraction()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `GET` | `/api/v1/variant-analysis/sessions` | `list_sessions()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `POST` | `/api/v1/variant-analysis/sessions` | `create_session()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `GET` | `/api/v1/variant-analysis/sessions/{session_id}` | `get_session()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `POST` | `/api/v1/variant-analysis/sessions/{session_id}/select-specification` | `select_specification_for_session()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `POST` | `/api/v1/variant-analysis/sessions/{session_id}/specification` | `upload_specification()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `POST` | `/api/v1/variant-analysis/sessions/{session_id}/replace-specification` | `replace_specification()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `POST` | `/api/v1/variant-analysis/sessions/{session_id}/inputs` | `upload_input_documents()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `DELETE` | `/api/v1/variant-analysis/sessions/{session_id}/inputs/{input_id}` | `delete_input_document()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `POST` | `/api/v1/variant-analysis/sessions/{session_id}/analyze` | `run_variant_analysis()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `GET` | `/api/v1/variant-analysis/sessions/{session_id}/matrix` | `get_comparison_matrix()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `GET` | `/api/v1/variant-analysis/sessions/{session_id}/findings` | `list_findings()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `POST` | `/api/v1/variant-analysis/findings/{finding_id}/review` | `record_reviewer_decision()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `POST` | `/api/v1/variant-analysis/findings/{finding_id}/link-qms` | `link_finding_to_qms()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `GET` | `/api/v1/variant-analysis/sessions/{session_id}/export` | `export_analysis_report()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `PATCH` | `/api/v1/variant-analysis/specifications/{spec_id}/requirements/{requirement_id}` | `correct_specification_requirement()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `POST` | `/api/v1/variant-analysis/specifications/{spec_id}/approve` | `approve_specification()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Variant Analysis | `GET` | `/api/v1/variant-analysis/sessions/{session_id}/inputs/{input_id}/original` | `download_input_original()` | `variant_analysis.py` | JWT Required | **IMPLEMENTED** |
| Knowledge | `GET` | `/api/v1/knowledge/documents` | `list_documents()` | `knowledge.py` | JWT Required | **IMPLEMENTED** |
| Knowledge | `GET` | `/api/v1/knowledge/documents/{doc_id}` | `get_document_details()` | `knowledge.py` | JWT Required | **IMPLEMENTED** |
| Knowledge | `DELETE` | `/api/v1/knowledge/documents/{doc_id}` | `delete_document()` | `knowledge.py` | JWT Required | **IMPLEMENTED** |
| Knowledge | `POST` | `/api/v1/knowledge/documents/bulk-delete` | `bulk_delete_documents()` | `knowledge.py` | JWT Required | **IMPLEMENTED** |
| Knowledge | `POST` | `/api/v1/knowledge/documents/{doc_id}/reprocess` | `reprocess_document()` | `knowledge.py` | JWT Required | **IMPLEMENTED** |
| Knowledge | `POST` | `/api/v1/knowledge/upload` | `upload_documents()` | `knowledge.py` | JWT Required | **IMPLEMENTED** |
| Knowledge | `POST` | `/api/v1/knowledge/query` | `ask_ai_center()` | `knowledge.py` | JWT Required | **IMPLEMENTED** |
| Knowledge | `GET` | `/api/v1/knowledge/documents/{doc_id}/original` | `download_knowledge_original()` | `knowledge.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/executive-metrics` | `get_executive_qms_metrics()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/deviations/analytics` | `get_deviation_analytics()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/events` | `list_quality_events()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/events` | `create_quality_event()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/events/{event_id}` | `get_quality_event_detail()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/events/{event_id}/transition` | `transition_event_status()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/investigations` | `list_investigations()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/investigations` | `create_investigation()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/investigations/{inv_id}/disposition` | `set_investigation_disposition()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/rcas` | `list_rcas()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/rcas` | `create_rca()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/capas/analytics` | `get_capa_analytics()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/capas` | `list_capas()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/capas` | `create_capa()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `PUT` | `/api/v1/qms/capas/{capa_id}/status` | `update_capa_status()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/effectiveness-checks` | `list_effectiveness_checks()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/effectiveness-checks/{check_id}/outcome` | `record_effectiveness_outcome()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/change-controls/analytics` | `get_change_control_analytics()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/change-controls/{change_id}/temporary-extension` | `extend_temporary_change()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/change-controls/{change_id}/convert-to-permanent` | `convert_temporary_change_to_permanent()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/change-controls` | `list_change_controls()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/change-controls` | `create_change_control()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/qbd-records` | `list_qbd_records()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/qbd-records` | `create_qbd_record()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/extensions` | `list_extensions()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/extensions/request` | `submit_extension_request()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/extensions/{ext_id}/review` | `review_extension_request()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/ai-assist/triage` | `ai_triage_assist()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/config/taxonomy` | `get_system_taxonomy()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/config/taxonomy` | `create_taxonomy_entry()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `DELETE` | `/api/v1/qms/config/taxonomy/{taxonomy_id}` | `deactivate_taxonomy_entry()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/master/departments` | `list_master_departments()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/master/departments` | `create_master_department()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `PUT` | `/api/v1/qms/master/departments/{dept_id}` | `update_master_department()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/master/products` | `list_master_products()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/master/products` | `create_master_product()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `PUT` | `/api/v1/qms/master/products/{product_id}` | `update_master_product()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/master/formulations` | `list_master_formulations()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/master/formulations` | `create_master_formulation()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/master/formulations/{form_id}/approve` | `approve_master_formulation()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/master/specifications` | `list_master_specifications()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/master/specifications` | `create_master_specification()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/master/specifications/{spec_id}/supersede` | `supersede_master_specification()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/master/batches` | `list_master_batches()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/master/batches` | `create_master_batch()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `PUT` | `/api/v1/qms/master/batches/{batch_id}/status` | `update_batch_status()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/master/equipments` | `list_master_equipments()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/lab-tests` | `list_lab_tests()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/lab-tests` | `record_lab_test()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/lab-tests/{test_id}/create-oos-event` | `create_oos_event_from_lab_test()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/investigations/{inv_id}` | `get_investigation_detail()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `PUT` | `/api/v1/qms/investigations/{inv_id}/sections` | `update_investigation_sections()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/investigations/{inv_id}/link-rca` | `link_rca_to_investigation()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/investigations/{inv_id}/link-capa` | `link_capa_to_investigation()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/investigations/{inv_id}/link-deviation` | `link_deviation_to_investigation()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `POST` | `/api/v1/qms/investigations/{inv_id}/link-change-control` | `link_change_control_to_investigation()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms | `GET` | `/api/v1/qms/analytics/cross-kpis` | `get_cross_module_kpis()` | `qms.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/master/materials` | `list_materials()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/master/materials` | `create_material()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/master/equipments` | `create_equipment()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/reviews/bmr` | `list_bmr_reviews()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/reviews/bmr` | `create_bmr_review()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/reviews/bmr/{review_id}/signoff` | `signoff_bmr_review()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/reviews/analytical` | `list_analytical_reviews()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/reviews/analytical` | `create_analytical_review()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/documents` | `list_controlled_documents()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/documents` | `create_controlled_document()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/training` | `list_training_records()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/training` | `assign_training()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/training/{training_id}/complete` | `complete_training()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/audits` | `list_audits()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/audits` | `schedule_audit()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/suppliers` | `list_supplier_evaluations()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/suppliers` | `create_supplier_evaluation()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/complaints` | `list_market_complaints()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/complaints` | `register_market_complaint()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/recalls` | `list_recalls()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/recalls` | `initiate_recall()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/risk-assessments` | `list_risk_assessments()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/risk-assessments` | `create_risk_assessment()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/validations` | `list_validations()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/validations` | `create_validation()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/calibrations` | `list_calibrations()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/calibrations` | `record_calibration()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/stability` | `list_stability_studies()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/stability` | `create_stability_study()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/apqr` | `list_apqr_reports()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/apqr/compile` | `compile_apqr()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/management-reviews` | `list_management_reviews()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/management-reviews` | `create_management_review()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/environmental` | `list_environmental_readings()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/environmental` | `log_environmental_reading()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/data-integrity` | `list_data_integrity_reviews()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/data-integrity` | `create_data_integrity_review()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/samples` | `list_samples()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/samples` | `register_sample()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/ebmr` | `list_ebmr_executions()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/ebmr/step-validate` | `validate_ebmr_step()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/regulatory-commitments` | `list_regulatory_commitments()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/regulatory-commitments` | `create_regulatory_commitment()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/reviews/process-parameters/trend` | `get_process_parameter_trend()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/reviews/analytical/statistics` | `get_analytical_statistics()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/reviews/convergence/control-strategy` | `get_convergence_control_strategy()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `POST` | `/api/v1/qms/reviews/convergence/save-strategy` | `save_convergence_strategy()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Qms Modules | `GET` | `/api/v1/qms/reports/modules-summary` | `get_modules_summary_reports()` | `qms_modules.py` | JWT Required | **IMPLEMENTED** |
| Agents | `GET` | `/api/v1/agents/list` | `list_lead_agents()` | `agents.py` | JWT Required | **IMPLEMENTED** |
| Agents | `GET` | `/api/v1/agents/stream` | `stream_agent_execution()` | `agents.py` | JWT Required | **IMPLEMENTED** |
| Agents | `GET` | `/api/v1/agents/runs` | `get_agent_runs()` | `agents.py` | JWT Required | **IMPLEMENTED** |
| Agents | `GET` | `/api/v1/agents/recommendations` | `get_pending_recommendations()` | `agents.py` | JWT Required | **IMPLEMENTED** |
| Agents | `POST` | `/api/v1/agents/recommendations/{rec_id}/decision` | `decide_recommendation()` | `agents.py` | JWT Required | **IMPLEMENTED** |
| Manufacturing | `GET` | `/api/v1/manufacturing/lines` | `get_lines_overview()` | `manufacturing.py` | Public / Form | **IMPLEMENTED** |
| Manufacturing | `GET` | `/api/v1/manufacturing/yield-intelligence` | `get_yield_intelligence()` | `manufacturing.py` | Public / Form | **IMPLEMENTED** |
| Manufacturing | `GET` | `/api/v1/manufacturing/live-batch` | `get_live_batch_tracker()` | `manufacturing.py` | Public / Form | **IMPLEMENTED** |
| Manufacturing | `GET` | `/api/v1/manufacturing/drift-alerts` | `get_drift_alerts()` | `manufacturing.py` | Public / Form | **IMPLEMENTED** |
| Quality | `GET` | `/api/v1/quality/kpis` | `get_quality_kpis()` | `quality.py` | JWT Required | **IMPLEMENTED** |
| Quality | `GET` | `/api/v1/quality/portfolio` | `get_portfolio_capability()` | `quality.py` | JWT Required | **IMPLEMENTED** |
| Quality | `GET` | `/api/v1/quality/cqa-drilldown` | `get_cqa_drilldown()` | `quality.py` | JWT Required | **IMPLEMENTED** |
| Quality | `GET` | `/api/v1/quality/events` | `get_quality_events()` | `quality.py` | JWT Required | **IMPLEMENTED** |
| Quality | `GET` | `/api/v1/quality/suppliers` | `get_supplier_materials()` | `quality.py` | JWT Required | **IMPLEMENTED** |
| Quality | `GET` | `/api/v1/quality/periodic-reviews` | `get_periodic_reviews()` | `quality.py` | JWT Required | **IMPLEMENTED** |
| Quality | `GET` | `/api/v1/quality/audit-readiness` | `get_audit_readiness()` | `quality.py` | JWT Required | **IMPLEMENTED** |
| Quality | `POST` | `/api/v1/quality/import-kaggle` | `import_kaggle_dataset()` | `quality.py` | JWT Required | **IMPLEMENTED** |
| Regulatory | `GET` | `/api/v1/regulatory/submissions` | `get_submissions()` | `regulatory.py` | Public / Form | **IMPLEMENTED** |
| Regulatory | `GET` | `/api/v1/regulatory/registrations` | `get_registrations()` | `regulatory.py` | Public / Form | **IMPLEMENTED** |
| Regulatory | `GET` | `/api/v1/regulatory/commitments` | `get_commitments()` | `regulatory.py` | Public / Form | **IMPLEMENTED** |
| Regulatory | `GET` | `/api/v1/regulatory/signals` | `get_regulatory_signals()` | `regulatory.py` | Public / Form | **IMPLEMENTED** |
| Supply | `GET` | `/api/v1/supply/sop-overview` | `get_sop_overview()` | `supply.py` | Public / Form | **IMPLEMENTED** |
| Supply | `GET` | `/api/v1/supply/stockout-risks` | `get_stockout_risks()` | `supply.py` | Public / Form | **IMPLEMENTED** |
| Supply | `GET` | `/api/v1/supply/supplier-scorecards` | `get_supplier_scorecards()` | `supply.py` | Public / Form | **IMPLEMENTED** |
| Supply | `GET` | `/api/v1/supply/capacity-heatmap` | `get_capacity_heatmap()` | `supply.py` | Public / Form | **IMPLEMENTED** |
| Supply | `POST` | `/api/v1/supply/what-if` | `calculate_what_if_impact()` | `supply.py` | Public / Form | **IMPLEMENTED** |
| Workspace | `GET` | `/api/v1/qms/workspace/config` | `workspace_config()` | `workspace.py` | JWT Required | **IMPLEMENTED** |
| Workspace | `GET` | `/api/v1/qms/workspace/reviews/export` | `export_review_history()` | `workspace.py` | JWT Required | **IMPLEMENTED** |
| Workspace | `GET` | `/api/v1/qms/workspace/reviews` | `reviews()` | `workspace.py` | JWT Required | **IMPLEMENTED** |
| Workspace | `POST` | `/api/v1/qms/workspace/reviews/{review_id}/decision` | `review_decision()` | `workspace.py` | JWT Required | **IMPLEMENTED** |
| Workspace | `GET` | `/api/v1/qms/workspace/summary` | `summary()` | `workspace.py` | JWT Required | **IMPLEMENTED** |
| Workspace | `GET` | `/api/v1/qms/workspace/{module}/export` | `export()` | `workspace.py` | JWT Required | **IMPLEMENTED** |
| Workspace | `GET` | `/api/v1/qms/workspace/{module}` | `list_records()` | `workspace.py` | JWT Required | **IMPLEMENTED** |
| Workspace | `POST` | `/api/v1/qms/workspace/{module}` | `create()` | `workspace.py` | JWT Required | **IMPLEMENTED** |
| Workspace | `GET` | `/api/v1/qms/workspace/{module}/{record_id}` | `detail()` | `workspace.py` | JWT Required | **IMPLEMENTED** |
| Workspace | `PATCH` | `/api/v1/qms/workspace/{module}/{record_id}` | `update()` | `workspace.py` | JWT Required | **IMPLEMENTED** |
| Workspace | `POST` | `/api/v1/qms/workspace/{module}/{record_id}/transition` | `transition()` | `workspace.py` | JWT Required | **IMPLEMENTED** |
| Workspace | `POST` | `/api/v1/qms/workspace/{module}/{record_id}/evidence` | `upload_evidence()` | `workspace.py` | JWT Required | **IMPLEMENTED** |
| Workspace | `GET` | `/api/v1/qms/workspace/{module}/{record_id}/evidence/{evidence_id}` | `download_evidence()` | `workspace.py` | JWT Required | **IMPLEMENTED** |

**Total Documented API Endpoints:** 200