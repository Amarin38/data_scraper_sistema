from .aseguradora_model import AseguradoraModel
from .carga_log_model import CargaLogModel
from .chasis_marca_model import ChasisMarcaModel
from .chasis_modelo_model import ChasisModeloModel
from .consulta_guardada_model import ConsultaGuardadaModel
from .consulta_sql_log_model import ConsultaSqlLogModel
from .estadisticas import (
    ConteoStockModel,
    DuracionRepuestosModel,
    IndiceConsumoModel,
    PrevisionModel,
)
from .existencia_stock_model import ExistenciaStockModel
from .ficha_stock_model import FichaStockModel
from .google_sheets.garantias_model import GarantiasModel
from .google_sheets.google_sheet_mixin import GoogleSheetMixin
from .parque_movil_historial_model import ParqueMovilHistorialModel
from .parque_movil_model import ParqueMovilModel
from .repuesto_fijado_model import RepuestoFijadoModel
from .repuesto_model import RepuestoModel
from .usuario_model import UsuarioModel
from .usuario_preferencia_model import UsuarioPreferencia
